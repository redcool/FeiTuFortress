/**
 * 719 载具控制器。
 * 原因：专门负责玩家载具的运动学更新、平滑转向、炮塔瞄准、受伤与无敌帧以及武器升级管理。
 */
import { SIMULATION_RULES, WEAPON_RULES } from '../generated/GameTuning.js';

export class VehicleController {
  /**
   * 按输入指令推进载具位置、朝向与冷却时间。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} inputSnapshot - 本帧输入采样。
   * @param {number} deltaSeconds - 固定时间步长（秒）。
   * @param {(positionX: number, positionZ: number, radius: number) => { positionX: number, positionZ: number, collided: boolean }} resolveMovement - 地图碰撞解析回调。
   * @returns {void}
   */
  updateVehicle(missionState, inputSnapshot, deltaSeconds, resolveMovement) {
    const vehicle = missionState.vehicle;
    vehicle.invulnerableRemainingSeconds = Math.max(
      0,
      vehicle.invulnerableRemainingSeconds - deltaSeconds,
    );
    vehicle.machineGunCooldownRemainingSeconds = Math.max(
      0,
      vehicle.machineGunCooldownRemainingSeconds - deltaSeconds,
    );
    vehicle.explosiveCooldownRemainingSeconds = Math.max(
      0,
      vehicle.explosiveCooldownRemainingSeconds - deltaSeconds,
    );
    vehicle.missileCooldownRemainingSeconds = Math.max(
      0,
      (vehicle.missileCooldownRemainingSeconds ?? 0) - deltaSeconds,
    );
    vehicle.meleeRamCooldownRemainingSeconds = Math.max(
      0,
      (vehicle.meleeRamCooldownRemainingSeconds ?? 0) - deltaSeconds,
    );
    vehicle.turboBoostRemainingSeconds = Math.max(
      0,
      (vehicle.turboBoostRemainingSeconds ?? 0) - deltaSeconds,
    );

    const moveVector = this.normalizeDirection(inputSnapshot.moveX, inputSnapshot.moveZ);
    const loadMultiplier = vehicle.loadSpeedMultiplier ?? 1.0;
    const tacticalSpeedMultiplier = vehicle.tacticalModifiers?.speedBonusMultiplier ?? 1.0;
    const turboMultiplier = vehicle.turboBoostRemainingSeconds > 0 ? 1.24 : 1.0;
    const speed = vehicle.profile.moveSpeed * loadMultiplier * tacticalSpeedMultiplier * turboMultiplier;
    const targetVelocityX = moveVector.directionX * speed;
    const targetVelocityZ = moveVector.directionZ * speed;

    // 加入轻微加速平滑，让吉普与重装装甲车都具备真实轮胎抓地手感。
    const blendFactor = Math.min(1, deltaSeconds * 12);
    vehicle.velocityX += (targetVelocityX - vehicle.velocityX) * blendFactor;
    vehicle.velocityZ += (targetVelocityZ - vehicle.velocityZ) * blendFactor;

    const desiredX = vehicle.positionX + vehicle.velocityX * deltaSeconds;
    const desiredZ = vehicle.positionZ + vehicle.velocityZ * deltaSeconds;
    const resolved = resolveMovement(desiredX, desiredZ, vehicle.profile.collisionRadius);
    vehicle.positionX = resolved.positionX;
    vehicle.positionZ = resolved.positionZ;

    this.updateStationaryChargeState(vehicle, deltaSeconds);
    this.updateHeadingAndTilt(vehicle, moveVector, deltaSeconds);
  }

  /**
   * 评估载具是否处于“停驻蓄力”状态：短暂停稳可加速重炮装填并蓄满过载精准齐射。
   * @param {Record<string, any>} vehicle - 载具状态。
   * @param {number} deltaSeconds - 时间步长（秒）。
   * @returns {void}
   */
  updateStationaryChargeState(vehicle, deltaSeconds) {
    const tactics = WEAPON_RULES.cooldownTactics;
    const currentSpeed = Math.hypot(vehicle.velocityX, vehicle.velocityZ);
    const bracing = currentSpeed <= tactics.stationarySpeedThreshold;
    vehicle.isBracingStationary = bracing;

    if (bracing) {
      vehicle.stationarySeconds += deltaSeconds;
      // 停稳时额外推进一次装填增量，使总装填速率等于 stationaryReloadMultiplier。
      const bonusReloadSeconds = deltaSeconds * Math.max(0, tactics.stationaryReloadMultiplier - 1);
      vehicle.explosiveCooldownRemainingSeconds = Math.max(
        0,
        vehicle.explosiveCooldownRemainingSeconds - bonusReloadSeconds,
      );
      if (vehicle.stationarySeconds >= tactics.stationaryOverchargeSeconds) {
        vehicle.explosiveOvercharged = true;
      }
    } else {
      vehicle.stationarySeconds = 0;
    }
  }

  /**
   * 击毁天启敌军后缩减重炮剩余冷却，鼓励积极清怪形成进攻循环。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} refundSeconds - 缩减秒数。
   * @returns {void}
   */
  refundExplosiveCooldown(missionState, refundSeconds) {
    const vehicle = missionState.vehicle;
    vehicle.explosiveCooldownRemainingSeconds = Math.max(
      0,
      vehicle.explosiveCooldownRemainingSeconds - refundSeconds,
    );
  }

  /**
   * 对玩家载具施加伤害（重装机兵双层防御：先扣外挂装甲板，归零后再扣车体本体耐久，支持应急续命核心）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} damageAmount - 伤害值。
   * @returns {{ applied: boolean, destroyed: boolean, absorbedByArmor: number, emergencyRevived: boolean }} 受伤结算结果。
   */
  applyDamageToVehicle(missionState, damageAmount) {
    const vehicle = missionState.vehicle;
    if (vehicle.invulnerableRemainingSeconds > 0 || vehicle.hitPoints <= 0) {
      return { applied: false, destroyed: false, absorbedByArmor: 0, emergencyRevived: false };
    }
    const damageReduction = Math.min(
      0.55,
      Math.max(0, vehicle.tacticalModifiers?.incomingDamageReduction ?? 0),
    );
    let remainingDamage = Math.max(1, Math.round(Math.max(0, damageAmount) * (1 - damageReduction)));
    let absorbedByArmor = 0;

    if ((vehicle.armorPlates ?? 0) > 0) {
      absorbedByArmor = Math.min(vehicle.armorPlates, remainingDamage);
      vehicle.armorPlates = Math.max(0, vehicle.armorPlates - absorbedByArmor);
      remainingDamage -= absorbedByArmor;
    }

    if (remainingDamage > 0) {
      vehicle.hitPoints = Math.max(0, vehicle.hitPoints - remainingDamage);
    }

    let emergencyRevived = false;
    if (vehicle.hitPoints <= 0 && (vehicle.emergencyRevivesRemaining ?? 0) > 0) {
      vehicle.emergencyRevivesRemaining -= 1;
      vehicle.hitPoints = Math.round(vehicle.maximumHitPoints * 0.4);
      vehicle.armorPlates = Math.min(
        vehicle.maximumArmorPlates ?? 0,
        (vehicle.armorPlates ?? 0) + 25,
      );
      vehicle.invulnerableRemainingSeconds = 2.0;
      emergencyRevived = true;
    } else {
      vehicle.invulnerableRemainingSeconds = SIMULATION_RULES.playerInvulnerabilitySeconds;
    }

    return {
      applied: true,
      destroyed: vehicle.hitPoints <= 0,
      absorbedByArmor,
      emergencyRevived,
    };
  }

  /**
   * 恢复载具装甲值（撤离坪交付幸存者后调用）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} repairAmount - 修复值。
   * @returns {number} 实际恢复的装甲量。
   */
  repairVehicleArmor(missionState, repairAmount) {
    const vehicle = missionState.vehicle;
    const previousHitPoints = vehicle.hitPoints;
    vehicle.hitPoints = Math.min(vehicle.maximumHitPoints, vehicle.hitPoints + repairAmount);
    return vehicle.hitPoints - previousHitPoints;
  }

  /**
   * 尝试将副武器提升一级（最高受配置表上限约束）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {{ upgraded: boolean, currentLevel: number, weaponNameZh: string }} 升级结果。
   */
  upgradeExplosiveWeapon(missionState) {
    const vehicle = missionState.vehicle;
    const maximumLevel = WEAPON_RULES.explosiveLevels.length;
    if (vehicle.explosiveWeaponLevel >= maximumLevel) {
      const currentProfile = WEAPON_RULES.explosiveLevels[maximumLevel - 1];
      return {
        upgraded: false,
        currentLevel: vehicle.explosiveWeaponLevel,
        weaponNameZh: currentProfile.nameZh,
      };
    }
    vehicle.explosiveWeaponLevel += 1;
    const upgradedProfile = WEAPON_RULES.explosiveLevels[vehicle.explosiveWeaponLevel - 1];
    return {
      upgraded: true,
      currentLevel: vehicle.explosiveWeaponLevel,
      weaponNameZh: upgradedProfile.nameZh,
    };
  }

  /**
   * 更新车身朝向角与悬架倾角。
   * @param {Record<string, any>} vehicle - 载具状态。
   * @param {{ directionX: number, directionZ: number, magnitude: number }} moveVector - 移动方向。
   * @param {number} deltaSeconds - 时间步长。
   * @returns {void}
   */
  updateHeadingAndTilt(vehicle, moveVector, deltaSeconds) {
    if (moveVector.magnitude > 0.05) {
      // Three.js 默认车头沿 -Z，故绕 Y 轴朝向角为 atan2(-x, -z)。
      const targetHeading = Math.atan2(-moveVector.directionX, -moveVector.directionZ);
      const angularDifference = this.wrapAngleDifference(targetHeading - vehicle.headingRadians);
      const maxTurnStep = vehicle.profile.turnSpeedRadians * deltaSeconds;
      const clampedStep = Math.max(-maxTurnStep, Math.min(maxTurnStep, angularDifference));
      vehicle.headingRadians += clampedStep;
      vehicle.tiltRollRadians += (clampedStep * -2.2 - vehicle.tiltRollRadians) * Math.min(1, deltaSeconds * 10);
      vehicle.tiltPitchRadians += (-0.045 - vehicle.tiltPitchRadians) * Math.min(1, deltaSeconds * 8);
    } else {
      vehicle.tiltRollRadians *= Math.exp(-deltaSeconds * 10);
      vehicle.tiltPitchRadians *= Math.exp(-deltaSeconds * 10);
    }
  }

  /**
   * 更新武器瞄准方向：存在自动锁定目标时指向目标，否则跟随车身朝向。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any> | null} preferredTarget - 自动索敌锁定的优先目标。
   * @returns {void}
   */
  alignTurretToTarget(missionState, preferredTarget) {
    const vehicle = missionState.vehicle;
    if (preferredTarget) {
      vehicle.aimDirectionX = preferredTarget.directionX;
      vehicle.aimDirectionZ = preferredTarget.directionZ;
      return;
    }
    vehicle.aimDirectionX = -Math.sin(vehicle.headingRadians);
    vehicle.aimDirectionZ = -Math.cos(vehicle.headingRadians);
  }

  /**
   * 归一化二维方向向量。
   * @param {number} rawX - 原始 X 分量。
   * @param {number} rawZ - 原始 Z 分量。
   * @returns {{ directionX: number, directionZ: number, magnitude: number }} 归一化向量。
   */
  normalizeDirection(rawX, rawZ) {
    const magnitude = Math.hypot(rawX, rawZ);
    if (magnitude <= 0.0001) {
      return { directionX: 0, directionZ: 0, magnitude: 0 };
    }
    return {
      directionX: rawX / magnitude,
      directionZ: rawZ / magnitude,
      magnitude,
    };
  }

  /**
   * 将角度差折叠到 [-PI, PI] 区间，保证载具走最短路径转向。
   * @param {number} rawDifference - 原始角度差（弧度）。
   * @returns {number} 规范化角度差。
   */
  wrapAngleDifference(rawDifference) {
    let wrapped = rawDifference;
    while (wrapped > Math.PI) {
      wrapped -= Math.PI * 2;
    }
    while (wrapped < -Math.PI) {
      wrapped += Math.PI * 2;
    }
    return wrapped;
  }
}
