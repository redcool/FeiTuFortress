/**
 * 战斗与弹道结算系统。
 * 原因：统一处理玩家机枪、抛物线榴弹/导弹、破片二次爆炸、敌方弹幕以及油桶连锁引爆。
 */
import {
  ENVIRONMENT_RULES,
  ROGUELITE_RULES,
  SCORING_RULES,
  WEAPON_RULES,
} from '../generated/GameTuning.js';
import { CHASSIS_WEAPON_BY_SLOT } from '../generated/ChassisWeaponCatalog.js';

export class CombatSystem {
  /**
   * 尝试朝指定锁定目标发射主武器（车载机枪子弹）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} lockedTarget - 自动索敌返回的目标对象。
   * @returns {Record<string, any> | null} 成功发射时返回弹体事件，否则返回 null。
   */
  tryFireMachineGun(missionState, lockedTarget) {
    const vehicle = missionState.vehicle;
    if (!lockedTarget || vehicle.machineGunCooldownRemainingSeconds > 0) {
      return null;
    }
    const modifiers = vehicle.tacticalModifiers;
    vehicle.machineGunCooldownRemainingSeconds =
      vehicle.profile.machineGunCooldownSeconds * (modifiers?.machineGunCooldownMultiplier ?? 1.0);
    const muzzleOffset = vehicle.profile.collisionRadius + 0.65;
    const projectileCount = Math.max(1, modifiers?.machineGunProjectileCount ?? 1);
    const passengerAura =
      1 + (modifiers?.passengerDamageBonusPerSurvivor ?? 0) * vehicle.carriedSurvivors.length;
    const effectiveRange = WEAPON_RULES.machineGunRange * (modifiers?.machineGunRangeMultiplier ?? 1.0);
    const perpendicularX = -lockedTarget.directionZ;
    const perpendicularZ = lockedTarget.directionX;
    let firstProjectile = null;

    for (let index = 0; index < projectileCount; index += 1) {
      const lateralOffset =
        projectileCount === 1 ? 0 : (index - (projectileCount - 1) * 0.5) * 0.55;
      const projectile = {
        id: ++missionState.serialCounter,
        faction: 'player',
        kind: 'machine_gun',
        positionX:
          vehicle.positionX + lockedTarget.directionX * muzzleOffset + perpendicularX * lateralOffset,
        positionY: 1.05,
        positionZ:
          vehicle.positionZ + lockedTarget.directionZ * muzzleOffset + perpendicularZ * lateralOffset,
        velocityX: lockedTarget.directionX * WEAPON_RULES.machineGunBulletSpeed,
        velocityZ: lockedTarget.directionZ * WEAPON_RULES.machineGunBulletSpeed,
        radius: WEAPON_RULES.machineGunRadius,
        damage: Math.round(
          vehicle.profile.machineGunDamage *
            (modifiers?.machineGunDamageMultiplier ?? 1.0) *
            passengerAura,
        ),
        bossBonusRatio: modifiers?.bossMachineGunBonus ?? 0,
        remainingDistance: effectiveRange,
        expired: false,
      };
      missionState.projectiles.push(projectile);
      if (!firstProjectile) {
        firstProjectile = projectile;
      }
    }

    // 双系联动《弹雨榴弹协同》：车载机枪每发射 6 次，免费附带 1 枚微型破甲榴弹！
    vehicle.machineGunShotsFiredCount = (vehicle.machineGunShotsFiredCount ?? 0) + 1;
    if (modifiers?.duoBulletGrenadeActive && vehicle.machineGunShotsFiredCount % 6 === 0) {
      const miniDistance = Math.max(2.0, Math.min(24, lockedTarget.distance - muzzleOffset));
      const miniSpeed = 24;
      missionState.projectiles.push({
        id: ++missionState.serialCounter,
        faction: 'player',
        kind: 'explosive',
        weaponLevel: 1,
        overcharged: false,
        positionX: vehicle.positionX + lockedTarget.directionX * muzzleOffset,
        positionY: 1.25,
        positionZ: vehicle.positionZ + lockedTarget.directionZ * muzzleOffset,
        velocityX: lockedTarget.directionX * miniSpeed,
        velocityZ: lockedTarget.directionZ * miniSpeed,
        directionX: lockedTarget.directionX,
        directionZ: lockedTarget.directionZ,
        radius: 0.45,
        damage: Math.round(
          vehicle.profile.explosiveBaseDamage *
            0.55 *
            (modifiers?.explosiveDamageMultiplier ?? 1.0) *
            passengerAura,
        ),
        blastRadius: 3.4 * (modifiers?.explosiveRadiusMultiplier ?? 1.0),
        arcHeight: 2.2,
        elapsedFlightSeconds: 0,
        flightDurationSeconds: miniDistance / miniSpeed,
        splitClusterCount: 0,
        expired: false,
      });
    }

    return {
      kind: 'machine_gun_fired',
      positionX: firstProjectile.positionX,
      positionZ: firstProjectile.positionZ,
    };
  }

  /**
   * 尝试朝指定锁定目标发射副武器（抛物线破甲榴弹 / 高爆火箭 / 三向破片导弹），按目标距离精准落点。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} lockedTarget - 自动索敌返回的目标对象。
   * @returns {Record<string, any> | null} 成功发射时返回弹体事件，否则返回 null。
   */
  tryFireExplosive(missionState, lockedTarget) {
    const vehicle = missionState.vehicle;
    if (!lockedTarget || vehicle.explosiveCooldownRemainingSeconds > 0) {
      return null;
    }
    const levelProfile = this.getCurrentExplosiveLevelProfile(vehicle.explosiveWeaponLevel);
    const tactics = WEAPON_RULES.cooldownTactics;
    const modifiers = vehicle.tacticalModifiers;
    const isOvercharged = Boolean(vehicle.explosiveOvercharged);
    vehicle.explosiveOvercharged = false;
    vehicle.stationarySeconds = 0;
    vehicle.explosiveCooldownRemainingSeconds =
      vehicle.profile.explosiveCooldownSeconds * (modifiers?.explosiveCooldownMultiplier ?? 1.0);

    const muzzleOffset = vehicle.profile.collisionRadius + 0.5;
    // 按目标真实距离计算抛物线飞行时间，避免重炮越过目标落空。
    const travelDistance = Math.max(
      2.0,
      Math.min(levelProfile.range, lockedTarget.distance - muzzleOffset),
    );
    const flightDurationSeconds = travelDistance / levelProfile.speed;
    const overchargeDamageFactor = isOvercharged
      ? tactics.overchargeDamageMultiplier + (modifiers?.coreOverchargeDamageBonus ?? 0)
      : 1.0;
    const overchargeRadiusFactor = isOvercharged ? tactics.overchargeBlastRadiusMultiplier : 1.0;

    const projectile = {
      id: ++missionState.serialCounter,
      faction: 'player',
      kind: 'explosive',
      weaponLevel: levelProfile.level,
      overcharged: isOvercharged,
      positionX: vehicle.positionX + lockedTarget.directionX * muzzleOffset,
      positionY: 1.3,
      positionZ: vehicle.positionZ + lockedTarget.directionZ * muzzleOffset,
      velocityX: lockedTarget.directionX * levelProfile.speed,
      velocityZ: lockedTarget.directionZ * levelProfile.speed,
      directionX: lockedTarget.directionX,
      directionZ: lockedTarget.directionZ,
      radius: isOvercharged ? 0.65 : 0.55,
      damage: Math.round(
        vehicle.profile.explosiveBaseDamage *
          levelProfile.damageMultiplier *
          overchargeDamageFactor *
          (modifiers?.explosiveDamageMultiplier ?? 1.0),
      ),
      blastRadius:
        vehicle.profile.explosiveBaseBlastRadius *
        levelProfile.blastRadiusMultiplier *
        overchargeRadiusFactor *
        (modifiers?.explosiveRadiusMultiplier ?? 1.0),
      arcHeight: levelProfile.arcHeight,
      elapsedFlightSeconds: 0,
      flightDurationSeconds,
      splitClusterCount: levelProfile.splitClusterCount + (modifiers?.bonusClusterFragments ?? 0),
      expired: false,
    };
    missionState.projectiles.push(projectile);
    return {
      kind: 'explosive_fired',
      positionX: projectile.positionX,
      positionZ: projectile.positionZ,
      weaponLevel: levelProfile.level,
      overcharged: isOvercharged,
    };
  }

  /**
   * 发射追踪导弹齐射（生存优先：锁定场上威胁度最高的活体敌军，一次齐射 3 发追踪弹）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any> | null} threatTarget - 自动索敌锁定的最高危敌军。
   * @returns {Record<string, any> | null} 发射成功返回事件对象，否则返回 null。
   */
  tryFireMissileSalvo(missionState, threatTarget) {
    const vehicle = missionState.vehicle;
    if (
      !threatTarget ||
      (vehicle.missileCharges ?? 0) <= 0 ||
      (vehicle.missileCooldownRemainingSeconds ?? 0) > 0
    ) {
      return null;
    }

    const missileProfile = CHASSIS_WEAPON_BY_SLOT.missile;
    const salvoCount = ROGUELITE_RULES.missileSalvoCount ?? 3;
    const modifiers = vehicle.tacticalModifiers;
    const baseDamage = Math.round(
      (missileProfile?.baseDamage ?? 72) *
        (modifiers?.explosiveDamageMultiplier ?? 1.0) *
        (modifiers?.missileDamageMultiplier ?? 1.0),
    );
    const blastRadius =
      (ROGUELITE_RULES.missileBlastRadius ?? 4.6) * (modifiers?.explosiveRadiusMultiplier ?? 1.0);

    vehicle.missileCharges -= 1;
    vehicle.missileCooldownRemainingSeconds = missileProfile?.cooldownSeconds ?? 2.5;

    const baseAngle = Math.atan2(threatTarget.directionX, threatTarget.directionZ);
    const speed = 28;

    for (let index = 0; index < salvoCount; index += 1) {
      const fanAngle = baseAngle + (index - (salvoCount - 1) * 0.5) * 0.38;
      const launchDirX = Math.sin(fanAngle);
      const launchDirZ = Math.cos(fanAngle);
      missionState.projectiles.push({
        id: ++missionState.serialCounter,
        faction: 'player',
        kind: 'homing_missile',
        targetEnemyId: threatTarget.id,
        positionX: vehicle.positionX + launchDirX * 1.6,
        positionY: 1.5,
        positionZ: vehicle.positionZ + launchDirZ * 1.6,
        velocityX: launchDirX * speed,
        velocityZ: launchDirZ * speed,
        speed,
        radius: 0.55,
        damage: baseDamage,
        blastRadius,
        remainingLifetimeSeconds: 3.2,
        expired: false,
      });
    }

    return {
      kind: 'missile_salvo_fired',
      targetEnemyId: threatTarget.id,
      targetNameZh: threatTarget.nameZh,
      remainingCharges: vehicle.missileCharges,
      positionX: vehicle.positionX,
      positionZ: vehicle.positionZ,
    };
  }

  /**
   * 当载具装配“近战冲撞槽（与大炮互斥）”时，检测车头电锯/撞矛对近身敌军与拘押所的动力撞击伤害。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {Array<Record<string, any>>} 本步触发的近战撞击事件。
   */
  resolveMeleeSawRam(missionState) {
    /** @type {Array<Record<string, any>>} */
    const meleeEvents = [];
    const vehicle = missionState.vehicle;
    if (vehicle.primaryHeavySlot !== 'melee' || (vehicle.meleeRamCooldownRemainingSeconds ?? 0) > 0) {
      return meleeEvents;
    }

    const currentSpeed = Math.hypot(vehicle.velocityX, vehicle.velocityZ);
    const meleeProfile = CHASSIS_WEAPON_BY_SLOT.melee;
    const reachRadius = vehicle.profile.collisionRadius + 1.55;
    const speedFactor = 0.75 + Math.min(1.3, currentSpeed / Math.max(8, vehicle.profile.moveSpeed));
    const ramDamage = Math.round(
      (meleeProfile?.baseDamage ?? 65) *
        speedFactor *
        (vehicle.tacticalModifiers?.meleeRamDamageMultiplier ?? 1.0),
    );

    let hitAnything = false;
    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const offsetX = enemy.positionX - vehicle.positionX;
      const offsetZ = enemy.positionZ - vehicle.positionZ;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance <= reachRadius + enemy.collisionRadius) {
        this.applyDamageToEnemy(missionState, enemy, ramDamage, meleeEvents);
        // 冲撞非固定单位附带强力击退，防止泥头车被猎犬卡死
        if (enemy.behavior !== 'turret' && enemy.behavior !== 'fortress_boss' && distance > 0.05) {
          enemy.positionX += (offsetX / distance) * 2.4;
          enemy.positionZ += (offsetZ / distance) * 2.4;
        }
        hitAnything = true;
      }
    }

    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        prisonCamp.positionX - vehicle.positionX,
        prisonCamp.positionZ - vehicle.positionZ,
      );
      if (distance <= reachRadius + prisonCamp.collisionRadius) {
        this.damagePrisonCamp(missionState, prisonCamp, ramDamage, meleeEvents);
        hitAnything = true;
      }
    }

    if (hitAnything) {
      vehicle.meleeRamCooldownRemainingSeconds =
        (meleeProfile?.cooldownSeconds ?? 0.45) *
        (vehicle.tacticalModifiers?.explosiveCooldownMultiplier ?? 1.0);
      meleeEvents.push({
        kind: 'melee_ram_impact',
        damage: ramDamage,
        positionX: vehicle.positionX,
        positionZ: vehicle.positionZ,
      });
    }
    return meleeEvents;
  }

  /**
   * 双系联动《移动炮垒》：载具停驻蓄力时每 1.2 秒释放脉冲冲击波，震退并灼伤周围近身敌军。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 步进时间（秒）。
   * @returns {Array<Record<string, any>>} 触发的脉冲事件列表。
   */
  updateMobileBastionPulse(missionState, deltaSeconds) {
    /** @type {Array<Record<string, any>>} */
    const pulseEvents = [];
    const vehicle = missionState.vehicle;
    if (!vehicle.tacticalModifiers?.duoMobileBastionActive) {
      return pulseEvents;
    }
    vehicle.bastionPulseCooldownSeconds = Math.max(
      0,
      (vehicle.bastionPulseCooldownSeconds ?? 0) - deltaSeconds,
    );
    if (!vehicle.isBracingStationary || vehicle.bastionPulseCooldownSeconds > 0) {
      return pulseEvents;
    }

    const pulseRadius = 7.6;
    let affected = false;
    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const offsetX = enemy.positionX - vehicle.positionX;
      const offsetZ = enemy.positionZ - vehicle.positionZ;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance <= pulseRadius) {
        this.applyDamageToEnemy(missionState, enemy, 38, pulseEvents);
        if (enemy.behavior !== 'turret' && enemy.behavior !== 'fortress_boss' && distance > 0.05) {
          enemy.positionX += (offsetX / distance) * 3.0;
          enemy.positionZ += (offsetZ / distance) * 3.0;
        }
        affected = true;
      }
    }
    if (affected) {
      vehicle.bastionPulseCooldownSeconds = 1.2;
      missionState.explosions.push({
        id: ++missionState.serialCounter,
        positionX: vehicle.positionX,
        positionZ: vehicle.positionZ,
        radius: pulseRadius,
        durationSeconds: 0.3,
        remainingSeconds: 0.3,
      });
      pulseEvents.push({
        kind: 'explosion',
        positionX: vehicle.positionX,
        positionZ: vehicle.positionZ,
        radius: pulseRadius,
      });
    }
    return pulseEvents;
  }

  /**
   * 推进所有弹体飞行、更新爆炸视觉残留并收集本帧战斗结果事件。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 固定时间步长（秒）。
   * @param {(positionX: number, positionZ: number, radius: number) => boolean} isBlockedByTerrain - 地形阻挡查询回调。
   * @returns {Array<Record<string, any>>} 本帧产生的战斗事件列表。
   */
  updateCombat(missionState, deltaSeconds, isBlockedByTerrain) {
    /** @type {Array<Record<string, any>>} */
    const frameEvents = [];

    this.decayExplosionEffects(missionState, deltaSeconds);

    const activeSnapshot = missionState.projectiles.slice();
    for (const projectile of activeSnapshot) {
      if (projectile.expired) {
        continue;
      }
      if (projectile.kind === 'explosive' || projectile.kind === 'cluster_fragment') {
        this.stepExplosiveProjectile(missionState, projectile, deltaSeconds, frameEvents);
      } else if (projectile.kind === 'homing_missile') {
        this.stepHomingMissileProjectile(missionState, projectile, deltaSeconds, frameEvents);
      } else {
        this.stepDirectProjectile(
          missionState,
          projectile,
          deltaSeconds,
          isBlockedByTerrain,
          frameEvents,
        );
      }
    }

    missionState.projectiles = missionState.projectiles.filter(projectile => !projectile.expired);
    return frameEvents;
  }

  /**
   * 获取指定副武器等级对应的数值档位。
   * @param {number} weaponLevel - 副武器等级（1 起步）。
   * @returns {Record<string, any>} 等级配置对象。
   */
  getCurrentExplosiveLevelProfile(weaponLevel) {
    const clampedIndex = Math.max(
      0,
      Math.min(WEAPON_RULES.explosiveLevels.length - 1, weaponLevel - 1),
    );
    return WEAPON_RULES.explosiveLevels[clampedIndex];
  }

  /**
   * 衰减正在展示的爆炸光环，并在寿命结束时移除。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 时间步长。
   * @returns {void}
   */
  decayExplosionEffects(missionState, deltaSeconds) {
    for (const explosion of missionState.explosions) {
      explosion.remainingSeconds -= deltaSeconds;
    }
    missionState.explosions = missionState.explosions.filter(
      explosion => explosion.remainingSeconds > 0,
    );
  }

  /**
   * 步进追踪导弹：持续转向锁定目标（若原目标已毁则自动改追最近存活敌军），触敌后引发高爆范围伤害。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} projectile - 追踪导弹弹体。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  stepHomingMissileProjectile(missionState, projectile, deltaSeconds, frameEvents) {
    projectile.remainingLifetimeSeconds -= deltaSeconds;
    if (projectile.remainingLifetimeSeconds <= 0) {
      projectile.expired = true;
      this.detonateAtPoint(
        missionState,
        projectile.positionX,
        projectile.positionZ,
        projectile.blastRadius,
        projectile.damage,
        frameEvents,
      );
      return;
    }

    let targetEnemy = missionState.enemies.find(
      enemy => !enemy.destroyed && enemy.id === projectile.targetEnemyId,
    );
    if (!targetEnemy) {
      let nearestDistance = Infinity;
      for (const candidate of missionState.enemies) {
        if (candidate.destroyed) {
          continue;
        }
        const distance = Math.hypot(
          candidate.positionX - projectile.positionX,
          candidate.positionZ - projectile.positionZ,
        );
        if (distance < nearestDistance) {
          nearestDistance = distance;
          targetEnemy = candidate;
        }
      }
      if (targetEnemy) {
        projectile.targetEnemyId = targetEnemy.id;
      }
    }

    if (targetEnemy) {
      const toX = targetEnemy.positionX - projectile.positionX;
      const toZ = targetEnemy.positionZ - projectile.positionZ;
      const distance = Math.hypot(toX, toZ);
      if (distance > 0.05) {
        const desiredVx = (toX / distance) * projectile.speed;
        const desiredVz = (toZ / distance) * projectile.speed;
        const steerBlend = Math.min(1, deltaSeconds * 9.5);
        projectile.velocityX += (desiredVx - projectile.velocityX) * steerBlend;
        projectile.velocityZ += (desiredVz - projectile.velocityZ) * steerBlend;
      }
    }

    projectile.positionX += projectile.velocityX * deltaSeconds;
    projectile.positionZ += projectile.velocityZ * deltaSeconds;
    projectile.positionY = 1.45;

    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        enemy.positionX - projectile.positionX,
        enemy.positionZ - projectile.positionZ,
      );
      if (distance <= enemy.collisionRadius + projectile.radius + 0.45) {
        projectile.expired = true;
        this.detonateAtPoint(
          missionState,
          projectile.positionX,
          projectile.positionZ,
          projectile.blastRadius,
          projectile.damage,
          frameEvents,
        );
        return;
      }
    }
  }

  /**
   * 步进直飞弹体（玩家机枪弹或天启敌军弹幕）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} projectile - 弹体对象。
   * @param {number} deltaSeconds - 时间步长。
   * @param {(positionX: number, positionZ: number, radius: number) => boolean} isBlockedByTerrain - 地形查询回调。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  stepDirectProjectile(missionState, projectile, deltaSeconds, isBlockedByTerrain, frameEvents) {
    const stepX = projectile.velocityX * deltaSeconds;
    const stepZ = projectile.velocityZ * deltaSeconds;
    projectile.positionX += stepX;
    projectile.positionZ += stepZ;
    projectile.remainingDistance -= Math.hypot(stepX, stepZ);

    if (
      projectile.remainingDistance <= 0 ||
      isBlockedByTerrain(projectile.positionX, projectile.positionZ, projectile.radius)
    ) {
      projectile.expired = true;
      return;
    }

    if (projectile.faction === 'player') {
      this.checkPlayerBulletHits(missionState, projectile, frameEvents);
    } else {
      this.checkEnemyBulletHitsPlayer(missionState, projectile, frameEvents);
    }
  }

  /**
   * 步进抛物线爆炸弹体（榴弹/火箭/破片），可越过矮掩体直接轰击拘押所与炮台。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} projectile - 爆炸弹体对象。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  stepExplosiveProjectile(missionState, projectile, deltaSeconds, frameEvents) {
    projectile.elapsedFlightSeconds += deltaSeconds;
    projectile.positionX += projectile.velocityX * deltaSeconds;
    projectile.positionZ += projectile.velocityZ * deltaSeconds;

    const progress = Math.min(1, projectile.elapsedFlightSeconds / projectile.flightDurationSeconds);
    // 抛物线高度曲线：起点与落点贴近地面，中段拱起越过掩体。
    projectile.positionY = 0.7 + Math.sin(progress * Math.PI) * projectile.arcHeight;

    const directImpact = this.checkExplosiveEarlyImpact(missionState, projectile);
    if (directImpact || progress >= 1) {
      projectile.expired = true;
      this.detonateAtPoint(
        missionState,
        projectile.positionX,
        projectile.positionZ,
        projectile.blastRadius,
        projectile.damage,
        frameEvents,
      );
      if (projectile.splitClusterCount > 0) {
        this.spawnClusterFragments(missionState, projectile);
      }
    }
  }

  /**
   * 检测玩家机枪子弹是否命中敌军、油桶或拘押所。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} projectile - 玩家机枪弹体。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  checkPlayerBulletHits(missionState, projectile, frameEvents) {
    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        projectile.positionX - enemy.positionX,
        projectile.positionZ - enemy.positionZ,
      );
      if (distance <= enemy.collisionRadius + projectile.radius) {
        projectile.expired = true;
        const heavyTargetBonus =
          enemy.behavior === 'turret' || enemy.behavior === 'fortress_boss'
            ? 1 + (projectile.bossBonusRatio ?? 0)
            : 1.0;
        const effectiveDamage = Math.max(
          1,
          Math.round(projectile.damage * enemy.definition.machineGunResistance * heavyTargetBonus),
        );
        this.applyDamageToEnemy(missionState, enemy, effectiveDamage, frameEvents);
        return;
      }
    }

    for (const barrel of missionState.explosiveBarrels) {
      if (barrel.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        projectile.positionX - barrel.positionX,
        projectile.positionZ - barrel.positionZ,
      );
      if (distance <= barrel.collisionRadius + projectile.radius) {
        projectile.expired = true;
        this.damageExplosiveBarrel(missionState, barrel, projectile.damage, frameEvents);
        return;
      }
    }

    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        projectile.positionX - prisonCamp.positionX,
        projectile.positionZ - prisonCamp.positionZ,
      );
      if (distance <= prisonCamp.collisionRadius + projectile.radius) {
        projectile.expired = true;
        // 拘押所钢筋结构对轻机枪有高抗性，鼓励玩家使用副武器炸毁。
        const reducedDamage = Math.max(
          1,
          Math.round(projectile.damage * ENVIRONMENT_RULES.prisonCampMachineGunResistance),
        );
        this.damagePrisonCamp(missionState, prisonCamp, reducedDamage, frameEvents);
        return;
      }
    }
  }

  /**
   * 检测敌方弹幕是否命中玩家载具。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} projectile - 敌方弹体。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  checkEnemyBulletHitsPlayer(missionState, projectile, frameEvents) {
    const vehicle = missionState.vehicle;
    const distance = Math.hypot(
      projectile.positionX - vehicle.positionX,
      projectile.positionZ - vehicle.positionZ,
    );
    if (distance <= vehicle.profile.collisionRadius + projectile.radius) {
      projectile.expired = true;
      frameEvents.push({
        kind: 'player_hit_requested',
        damage: projectile.damage,
        positionX: projectile.positionX,
        positionZ: projectile.positionZ,
      });
    }
  }

  /**
   * 检测飞行中的爆炸弹体是否直接撞上高大目标（炮台、BOSS、拘押所或油桶）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} projectile - 爆炸弹体。
   * @returns {boolean} 是否提前引爆。
   */
  checkExplosiveEarlyImpact(missionState, projectile) {
    if (projectile.elapsedFlightSeconds < 0.08) {
      return false;
    }
    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        projectile.positionX - enemy.positionX,
        projectile.positionZ - enemy.positionZ,
      );
      if (distance <= enemy.collisionRadius + projectile.radius) {
        return true;
      }
    }
    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        projectile.positionX - prisonCamp.positionX,
        projectile.positionZ - prisonCamp.positionZ,
      );
      if (distance <= prisonCamp.collisionRadius + projectile.radius) {
        return true;
      }
    }
    for (const barrel of missionState.explosiveBarrels) {
      if (barrel.destroyed) {
        continue;
      }
      const distance = Math.hypot(
        projectile.positionX - barrel.positionX,
        projectile.positionZ - barrel.positionZ,
      );
      if (distance <= barrel.collisionRadius + projectile.radius) {
        return true;
      }
    }
    return false;
  }

  /**
   * 在指定世界坐标执行范围爆炸伤害，同时波及敌军、拘押所与周边油桶。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} centerX - 爆心横坐标。
   * @param {number} centerZ - 爆心纵坐标。
   * @param {number} blastRadius - 爆炸半径（米）。
   * @param {number} damage - 爆炸满额伤害。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  detonateAtPoint(missionState, centerX, centerZ, blastRadius, damage, frameEvents) {
    missionState.explosions.push({
      id: ++missionState.serialCounter,
      positionX: centerX,
      positionZ: centerZ,
      radius: blastRadius,
      remainingSeconds: 0.42,
      durationSeconds: 0.42,
    });
    frameEvents.push({
      kind: 'explosion',
      positionX: centerX,
      positionZ: centerZ,
      radius: blastRadius,
    });

    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const distance = Math.hypot(enemy.positionX - centerX, enemy.positionZ - centerZ);
      if (distance <= blastRadius + enemy.collisionRadius) {
        this.applyDamageToEnemy(missionState, enemy, damage, frameEvents);
      }
    }

    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const distance = Math.hypot(prisonCamp.positionX - centerX, prisonCamp.positionZ - centerZ);
      if (distance <= blastRadius + prisonCamp.collisionRadius) {
        this.damagePrisonCamp(missionState, prisonCamp, damage, frameEvents);
      }
    }

    for (const barrel of missionState.explosiveBarrels) {
      if (barrel.destroyed) {
        continue;
      }
      const distance = Math.hypot(barrel.positionX - centerX, barrel.positionZ - centerZ);
      if (distance <= blastRadius + barrel.collisionRadius) {
        this.damageExplosiveBarrel(missionState, barrel, damage, frameEvents);
      }
    }
  }

  /**
   * 三级破片导弹主弹爆开后，向左右垂直方向抛射两枚破片弹头。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} parentProjectile - 主导弹对象。
   * @returns {void}
   */
  spawnClusterFragments(missionState, parentProjectile) {
    const perpendicularX = -parentProjectile.directionZ;
    const perpendicularZ = parentProjectile.directionX;
    const sideMultipliers = [-1, 1];
    const flightDurationSeconds =
      WEAPON_RULES.clusterFragmentRange / WEAPON_RULES.clusterFragmentSpeed;

    for (const sideMultiplier of sideMultipliers) {
      missionState.projectiles.push({
        id: ++missionState.serialCounter,
        faction: 'player',
        kind: 'cluster_fragment',
        weaponLevel: parentProjectile.weaponLevel,
        positionX: parentProjectile.positionX,
        positionY: 1.0,
        positionZ: parentProjectile.positionZ,
        velocityX: perpendicularX * sideMultiplier * WEAPON_RULES.clusterFragmentSpeed,
        velocityZ: perpendicularZ * sideMultiplier * WEAPON_RULES.clusterFragmentSpeed,
        directionX: perpendicularX * sideMultiplier,
        directionZ: perpendicularZ * sideMultiplier,
        radius: 0.4,
        damage: Math.round(parentProjectile.damage * WEAPON_RULES.clusterFragmentDamageRatio),
        blastRadius: WEAPON_RULES.clusterFragmentBlastRadius,
        arcHeight: 1.4,
        elapsedFlightSeconds: 0,
        flightDurationSeconds,
        splitClusterCount: 0,
        expired: false,
      });
    }
  }

  /**
   * 扣减敌军生命值并在击毁时记分与广播事件。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 敌军对象。
   * @param {number} damage - 伤害值。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  applyDamageToEnemy(missionState, enemy, damage, frameEvents) {
    if (enemy.destroyed) {
      return;
    }
    // 关底 BOSS 在两侧要塞副炮塔存活期间享有 35% 联动重甲减伤，鼓励先拆副炮塔或持续高强度集火。
    let finalDamage = damage;
    if (enemy.behavior === 'fortress_boss') {
      const hasLiveFortressTurret = missionState.enemies.some(
        other => !other.destroyed && other.enemyTypeId === 'fortress_side_turret',
      );
      if (hasLiveFortressTurret) {
        finalDamage = Math.max(1, Math.round(damage * 0.65));
      }
    }
    enemy.hitPoints = Math.max(0, enemy.hitPoints - finalDamage);
    enemy.hitFlashRemainingSeconds = 0.14;
    frameEvents.push({
      kind: 'enemy_hit',
      enemyId: enemy.id,
      positionX: enemy.positionX,
      positionZ: enemy.positionZ,
    });
    if (enemy.hitPoints <= 0) {
      enemy.destroyed = true;
      missionState.score += enemy.definition.scoreValue;
      missionState.enemiesDestroyedCount += 1;
      frameEvents.push({
        kind: 'enemy_destroyed',
        enemyId: enemy.id,
        enemyTypeId: enemy.enemyTypeId,
        behavior: enemy.behavior,
        positionX: enemy.positionX,
        positionZ: enemy.positionZ,
        scoreGain: enemy.definition.scoreValue,
      });
    }
  }

  /**
   * 损伤拘押所并在炸毁后触发释放幸存者事件。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} prisonCamp - 拘押所对象。
   * @param {number} damage - 伤害值。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  damagePrisonCamp(missionState, prisonCamp, damage, frameEvents) {
    if (prisonCamp.destroyed) {
      return;
    }
    prisonCamp.hitPoints = Math.max(0, prisonCamp.hitPoints - damage);
    if (prisonCamp.hitPoints <= 0) {
      prisonCamp.destroyed = true;
      missionState.score += SCORING_RULES.scorePerPrisonDestroyed;
      frameEvents.push({
        kind: 'prison_destroyed',
        prisonCampId: prisonCamp.id,
        positionX: prisonCamp.positionX,
        positionZ: prisonCamp.positionZ,
      });
    }
  }

  /**
   * 损伤油桶并在引爆后触发二次范围爆炸。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} barrel - 油桶对象。
   * @param {number} damage - 伤害值。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  damageExplosiveBarrel(missionState, barrel, damage, frameEvents) {
    if (barrel.destroyed) {
      return;
    }
    barrel.hitPoints = Math.max(0, barrel.hitPoints - damage);
    if (barrel.hitPoints <= 0) {
      barrel.destroyed = true;
      this.detonateAtPoint(
        missionState,
        barrel.positionX,
        barrel.positionZ,
        ENVIRONMENT_RULES.explosiveBarrelBlastRadius,
        ENVIRONMENT_RULES.explosiveBarrelBlastDamage,
        frameEvents,
      );
    }
  }
}
