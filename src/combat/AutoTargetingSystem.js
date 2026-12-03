/**
 * 双武器自动索敌系统。
 * 原因：让 PC 与手机端玩家只需专注驾驶走位，由本系统根据射程与目标优先级分别锁定
 *       机枪目标与重炮（榴弹/导弹）目标，靠走位控距与武器冷却节拍形成核心战术深度。
 */
import { AUTO_TARGETING_RULES, WEAPON_RULES } from '../generated/GameTuning.js';

export class AutoTargetingSystem {
  /**
   * 为玩家载具同时挑选本帧主武器（机枪）与副武器（破甲榴弹/导弹）的最佳锁定目标。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @returns {{ machineGunTarget: Record<string, any> | null, explosiveTarget: Record<string, any> | null }}
   */
  resolveTargets(missionState) {
    const vehicle = missionState.vehicle;
    const explosiveProfile = this.getExplosiveProfile(vehicle.explosiveWeaponLevel);

    const effectiveMachineGunRange =
      WEAPON_RULES.machineGunRange * (vehicle.tacticalModifiers?.machineGunRangeMultiplier ?? 1.0);
    const machineGunTarget = this.selectBestTarget(
      missionState,
      effectiveMachineGunRange,
      AUTO_TARGETING_RULES.machineGunPriorityBonus,
    );
    const explosiveTarget =
      vehicle.primaryHeavySlot === 'melee'
        ? null
        : this.selectBestTarget(
            missionState,
            explosiveProfile.range,
            AUTO_TARGETING_RULES.explosivePriorityBonus,
          );
    const missileTarget = this.selectHighestThreatEnemy(missionState, 44);

    vehicle.lockedMachineGunTarget = machineGunTarget;
    vehicle.lockedExplosiveTarget = explosiveTarget;
    vehicle.lockedMissileTarget = missileTarget;

    return { machineGunTarget, explosiveTarget, missileTarget };
  }

  /**
   * 生存优先目标选择：专门为导弹槽锁定全图射程内“威胁度最高”的活体敌军（BOSS > 炮台 > 贴脸猎犬/射弹敌军）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} maximumRange - 追踪导弹最大锁定射程（米）。
   * @returns {Record<string, any> | null} 最危险敌军目标描述或 null。
   */
  selectHighestThreatEnemy(missionState, maximumRange = 44) {
    const vehicle = missionState.vehicle;
    const threatByBehavior = {
      fortress_boss: 140,
      turret: 95,
      patrol_pulse: 72,
      skirmisher: 68,
      chaser: 60,
    };
    let bestCandidate = null;
    let bestThreatScore = -Infinity;

    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const offsetX = enemy.positionX - vehicle.positionX;
      const offsetZ = enemy.positionZ - vehicle.positionZ;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance > maximumRange || distance <= 0.05) {
        continue;
      }
      // 威胁度 = 类型高危权重 + 当前剩余血量系数 + 近身贴脸紧急加权（第一目标是生存！）
      const baseThreat = threatByBehavior[enemy.behavior] ?? 50;
      const proximityDanger = Math.max(0, 26 - distance) * 1.4;
      const durabilityWeight = Math.min(40, enemy.hitPoints * 0.12);
      const totalThreatScore = baseThreat + proximityDanger + durabilityWeight;

      if (totalThreatScore > bestThreatScore) {
        bestThreatScore = totalThreatScore;
        bestCandidate = {
          kind: 'enemy',
          id: enemy.id,
          enemy,
          nameZh: enemy.nameZh,
          positionX: enemy.positionX,
          positionZ: enemy.positionZ,
          distance,
          directionX: offsetX / distance,
          directionZ: offsetZ / distance,
          threatScore: totalThreatScore,
        };
      }
    }
    return bestCandidate;
  }

  /**
   * 在指定射程内按“类型权重 - 距离”挑选最高分目标。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} maximumRange - 武器最大索敌射程（米）。
   * @param {Record<string, number>} priorityWeights - 各类目标的优先级加权表。
   * @returns {Record<string, any> | null} 最佳目标描述或 null。
   */
  selectBestTarget(missionState, maximumRange, priorityWeights) {
    const vehicle = missionState.vehicle;
    /** @type {Record<string, any> | null} */
    let bestCandidate = null;
    let bestScore = -Infinity;

    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const candidate = this.evaluateCandidate(
        vehicle,
        'enemy',
        enemy.id,
        enemy.positionX,
        enemy.positionZ,
        maximumRange,
        priorityWeights[enemy.behavior] ?? 5.0,
      );
      if (candidate && candidate.score > bestScore) {
        bestScore = candidate.score;
        bestCandidate = candidate;
      }
    }

    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const candidate = this.evaluateCandidate(
        vehicle,
        'prison_camp',
        prisonCamp.id,
        prisonCamp.positionX,
        prisonCamp.positionZ,
        maximumRange,
        priorityWeights.prisonCamp ?? 2.0,
      );
      if (candidate && candidate.score > bestScore) {
        bestScore = candidate.score;
        bestCandidate = candidate;
      }
    }

    for (const barrel of missionState.explosiveBarrels) {
      if (barrel.destroyed) {
        continue;
      }
      const hasNearbyEnemy = this.hasEnemyNearPoint(
        missionState.enemies,
        barrel.positionX,
        barrel.positionZ,
        AUTO_TARGETING_RULES.barrelThreatCheckRadius,
      );
      const weight = hasNearbyEnemy
        ? (priorityWeights.barrelWithNearbyEnemy ?? 12.0)
        : (priorityWeights.barrel ?? 2.0);
      const candidate = this.evaluateCandidate(
        vehicle,
        'barrel',
        barrel.id,
        barrel.positionX,
        barrel.positionZ,
        maximumRange,
        weight,
      );
      if (candidate && candidate.score > bestScore) {
        bestScore = candidate.score;
        bestCandidate = candidate;
      }
    }

    return bestCandidate;
  }

  /**
   * 评估单个候选目标是否在射程内，并计算其锁定得分与单位方向向量。
   * @param {Record<string, any>} vehicle - 玩家载具状态。
   * @param {string} targetKind - 目标类别。
   * @param {string} targetId - 目标唯一编号。
   * @param {number} targetX - 目标横坐标。
   * @param {number} targetZ - 目标纵坐标。
   * @param {number} maximumRange - 最大射程。
   * @param {number} priorityBonus - 类别优先级加分。
   * @returns {Record<string, any> | null} 合法候选对象或 null。
   */
  evaluateCandidate(vehicle, targetKind, targetId, targetX, targetZ, maximumRange, priorityBonus) {
    const offsetX = targetX - vehicle.positionX;
    const offsetZ = targetZ - vehicle.positionZ;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance > maximumRange || distance <= 0.05) {
      return null;
    }
    return {
      kind: targetKind,
      id: targetId,
      positionX: targetX,
      positionZ: targetZ,
      distance,
      directionX: offsetX / distance,
      directionZ: offsetZ / distance,
      score: priorityBonus - distance,
    };
  }

  /**
   * 检查油桶周围是否存在存活天启敌军，用于判断引爆油桶的战术收益。
   * @param {Array<Record<string, any>>} enemies - 敌军列表。
   * @param {number} centerX - 油桶横坐标。
   * @param {number} centerZ - 油桶纵坐标。
   * @param {number} checkRadius - 检查半径。
   * @returns {boolean} 周围是否有敌军。
   */
  hasEnemyNearPoint(enemies, centerX, centerZ, checkRadius) {
    for (const enemy of enemies) {
      if (enemy.destroyed) {
        continue;
      }
      if (Math.hypot(enemy.positionX - centerX, enemy.positionZ - centerZ) <= checkRadius) {
        return true;
      }
    }
    return false;
  }

  /**
   * 获取当前副武器等级对应的数值档位。
   * @param {number} weaponLevel - 副武器等级。
   * @returns {Record<string, any>} 档位配置。
   */
  getExplosiveProfile(weaponLevel) {
    const clampedIndex = Math.max(
      0,
      Math.min(WEAPON_RULES.explosiveLevels.length - 1, weaponLevel - 1),
    );
    return WEAPON_RULES.explosiveLevels[clampedIndex];
  }
}
