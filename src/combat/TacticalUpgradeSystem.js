/**
 * 局内战术三选一强化系统。
 * 原因：将营救交付与肉鸽成长打通，所有强化卡数值均来自 data/upgrades.csv（编译为 upgrades.bin），
 *       本模块只负责候选抽取、层数上限过滤与将所选词条叠加到玩家载具修饰器上。
 */
import { UPGRADE_CATALOG, findUpgradeById } from '../generated/UpgradeCatalog.js';

export class TacticalUpgradeSystem {
  /**
   * 为玩家生成最多 3 张未满层的战术强化候选卡（确定性轮转洗牌，不依赖不可控随机数）。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @returns {Array<Record<string, any>>} 候选强化卡数组。
   */
  rollUpgradeChoices(missionState) {
    const vehicle = missionState.vehicle;
    const available = UPGRADE_CATALOG.filter(card => {
      const currentStacks = vehicle.upgradeStacks[card.id] ?? 0;
      return currentStacks < card.maxStacks;
    });

    if (available.length <= 3) {
      return available.map(card => ({
        ...card,
        nextStackLevel: (vehicle.upgradeStacks[card.id] ?? 0) + 1,
      }));
    }

    // 使用战局状态派生的确定性偏移抽取三张不重复卡片，便于测试复现且每轮组合多样。
    const seed =
      missionState.rescuedSurvivorsCount * 7 +
      missionState.enemiesDestroyedCount * 3 +
      missionState.levelIndex * 5;
    /** @type {Array<Record<string, any>>} */
    const chosen = [];
    const pool = available.slice();
    let cursor = Math.abs(seed);

    while (chosen.length < 3 && pool.length > 0) {
      const pickIndex = cursor % pool.length;
      const picked = pool.splice(pickIndex, 1)[0];
      chosen.push({
        ...picked,
        nextStackLevel: (vehicle.upgradeStacks[picked.id] ?? 0) + 1,
      });
      cursor = cursor * 5 + 3;
    }
    return chosen;
  }

  /**
   * 应用玩家选中的强化卡片，更新载具增益修饰器与叠加层数。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {string} upgradeId - 选中的强化编号。
   * @returns {{ applied: boolean, card: Record<string, any> | null, stackLevel: number }}
   */
  applyUpgradeChoice(missionState, upgradeId) {
    const card = findUpgradeById(upgradeId);
    if (!card) {
      return { applied: false, card: null, stackLevel: 0 };
    }
    const vehicle = missionState.vehicle;
    const currentStacks = vehicle.upgradeStacks[card.id] ?? 0;
    if (currentStacks >= card.maxStacks) {
      return { applied: false, card, stackLevel: currentStacks };
    }

    const nextStackLevel = currentStacks + 1;
    vehicle.upgradeStacks[card.id] = nextStackLevel;
    const modifiers = vehicle.tacticalModifiers;

    if (card.effectKey === 'machineGunProjectilesAdd') {
      modifiers.machineGunProjectileCount += Math.round(card.effectValue);
    } else if (card.effectKey === 'explosiveCooldownScale') {
      modifiers.explosiveCooldownMultiplier *= card.effectValue;
    } else if (card.effectKey === 'rescueMagnetBonus') {
      modifiers.rescueDetectScale += card.effectValue;
      modifiers.survivorSpeedScale += card.effectValue * 0.64;
    } else if (card.effectKey === 'armorMaxAndHeal') {
      const bonusArmor = Math.round(card.effectValue);
      if ((vehicle.maximumArmorPlates ?? 0) > 0) {
        vehicle.maximumArmorPlates += bonusArmor;
        vehicle.armorPlates = Math.min(vehicle.maximumArmorPlates, vehicle.armorPlates + bonusArmor + 10);
        vehicle.hitPoints = Math.min(vehicle.maximumHitPoints, vehicle.hitPoints + 15);
      } else {
        vehicle.maximumHitPoints += bonusArmor;
        vehicle.hitPoints = Math.min(vehicle.maximumHitPoints, vehicle.hitPoints + bonusArmor + 10);
      }
    } else if (card.effectKey === 'killCooldownRefundAdd') {
      modifiers.bonusKillCooldownRefundSeconds += card.effectValue;
    } else if (card.effectKey === 'explosivePowerBonus') {
      modifiers.explosiveDamageMultiplier += card.effectValue;
      modifiers.explosiveRadiusMultiplier += card.effectValue * 0.6;
      modifiers.meleeRamDamageMultiplier = (modifiers.meleeRamDamageMultiplier ?? 1.0) + card.effectValue;
    } else if (card.effectKey === 'missileChargesAdd') {
      vehicle.missileCharges = (vehicle.missileCharges ?? 0) + Math.round(card.effectValue);
    } else if (card.effectKey === 'speedAndRamBonus') {
      modifiers.speedBonusMultiplier = (modifiers.speedBonusMultiplier ?? 1.0) + card.effectValue;
      modifiers.meleeRamDamageMultiplier = (modifiers.meleeRamDamageMultiplier ?? 1.0) + 0.3;
    }

    return { applied: true, card, stackLevel: nextStackLevel };
  }
}
