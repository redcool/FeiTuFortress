/**
 * 局内战术三选一强化与双系联动系统（v0.1.1.0：四大兵工派系 20 张常规卡 + 4 张双系联动传奇卡）。
 * 原因：所有强化卡由 data/upgrades.csv 编译驱动；本模块负责派系权重抽取、稀有度数值提档、
 *       双系联动解锁判定，以及将所选词条叠加到载具修饰器上。
 */
import { UPGRADE_CATALOG, findUpgradeById } from '../generated/UpgradeCatalog.js';

const RARITY_MULTIPLIERS = Object.freeze([1.0, 1.25, 1.55]);

export class TacticalUpgradeSystem {
  /**
   * 统计当前载具在四大兵工派系中的常规强化层数（用于判定双系联动传奇卡解锁）。
   * @param {Record<string, any>} vehicle - 玩家载具状态。
   * @returns {Record<string, number>} 各派系累计层数字典。
   */
  countFactionStacks(vehicle) {
    const counts = {
      fire_control: 0,
      demolition: 0,
      iron_ram: 0,
      rescue_support: 0,
    };
    const stacks = vehicle.upgradeStacks ?? {};
    for (const card of UPGRADE_CATALOG) {
      if (card.isDuo) {
        continue;
      }
      const level = stacks[card.id] ?? 0;
      if (level > 0 && card.faction in counts) {
        counts[card.faction] += level;
      }
    }
    return counts;
  }

  /**
   * 为玩家生成最多 3 张未满层的战术强化候选卡（支持路线派系加权、稀有度提档与双系联动优先）。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {{ preferredFaction?: string | null, rarityTier?: number }} [options] - 抽取偏好参数。
   * @returns {Array<Record<string, any>>} 候选强化卡数组。
   */
  rollUpgradeChoices(missionState, options = {}) {
    const vehicle = missionState.vehicle;
    const factionStacks = this.countFactionStacks(vehicle);
    const preferredFaction = options.preferredFaction ?? null;
    const rarityTier = Math.max(0, Math.min(2, options.rarityTier ?? 0));

    const eligibleDuoCards = [];
    const eligibleRegularCards = [];

    for (const card of UPGRADE_CATALOG) {
      const currentStacks = vehicle.upgradeStacks[card.id] ?? 0;
      if (currentStacks >= card.maxStacks) {
        continue;
      }
      if (card.isDuo) {
        const primaryReady = (factionStacks[card.faction] ?? 0) >= 2;
        const pairReady = (factionStacks[card.duoPairFaction] ?? 0) >= 2;
        if (primaryReady && pairReady) {
          eligibleDuoCards.push(card);
        }
      } else {
        eligibleRegularCards.push(card);
      }
    }

    const chosen = [];
    const seed = Math.abs(
      missionState.rescuedSurvivorsCount * 7 +
        missionState.enemiesDestroyedCount * 3 +
        missionState.levelIndex * 5 +
        (missionState.levelDefinition?.roomNumber ?? 1) * 11,
    );
    let cursor = seed;

    const decorateCard = card => ({
      ...card,
      rarityTier: card.isDuo ? 2 : rarityTier,
      nextStackLevel: (vehicle.upgradeStacks[card.id] ?? 0) + 1,
    });

    // 若满足双系联动解锁条件，优先把 1 张双系传奇卡放入首位，带来构筑成型高潮感。
    if (eligibleDuoCards.length > 0) {
      const duoPick = eligibleDuoCards[cursor % eligibleDuoCards.length];
      chosen.push(decorateCard(duoPick));
      cursor = cursor * 5 + 3;
    }

    // 若当前房间路线带有指定兵工派系标签，优先从该派系池中抽取 1~2 张呼应路线承诺。
    const remainingPool = eligibleRegularCards.slice();
    if (preferredFaction) {
      const factionMatches = remainingPool.filter(card => card.faction === preferredFaction);
      while (chosen.length < 2 && factionMatches.length > 0) {
        const matchIndex = cursor % factionMatches.length;
        const picked = factionMatches.splice(matchIndex, 1)[0];
        const globalIndex = remainingPool.findIndex(item => item.id === picked.id);
        if (globalIndex >= 0) {
          remainingPool.splice(globalIndex, 1);
        }
        chosen.push(decorateCard(picked));
        cursor = cursor * 5 + 7;
      }
    }

    // 从剩余未满层卡池中补足至 3 张不重复卡片。
    while (chosen.length < 3 && remainingPool.length > 0) {
      const pickIndex = cursor % remainingPool.length;
      const picked = remainingPool.splice(pickIndex, 1)[0];
      chosen.push(decorateCard(picked));
      cursor = cursor * 5 + 3;
    }

    return chosen;
  }

  /**
   * 应用玩家选中的强化卡片，按稀有度倍率更新载具增益修饰器与叠加层数。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {string} upgradeId - 选中的强化编号。
   * @param {number} [rarityTier] - 稀有度档位（0 标准 1.0x / 1 精良 1.25x / 2 传奇 1.55x）。
   * @returns {{ applied: boolean, card: Record<string, any> | null, stackLevel: number }}
   */
  applyUpgradeChoice(missionState, upgradeId, rarityTier = 0) {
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
    const scale = card.isDuo
      ? 1.0
      : (RARITY_MULTIPLIERS[Math.max(0, Math.min(2, rarityTier))] ?? 1.0);
    const scaledValue = card.effectValue * scale;

    if (card.effectKey === 'machineGunProjectilesAdd') {
      modifiers.machineGunProjectileCount += Math.round(card.effectValue);
    } else if (card.effectKey === 'machineGunFireRateScale') {
      const reduction = (1 - card.effectValue) * scale;
      modifiers.machineGunCooldownMultiplier =
        (modifiers.machineGunCooldownMultiplier ?? 1.0) * Math.max(0.55, 1 - reduction);
    } else if (card.effectKey === 'machineGunDamageBonus') {
      modifiers.machineGunDamageMultiplier =
        (modifiers.machineGunDamageMultiplier ?? 1.0) + scaledValue;
    } else if (card.effectKey === 'machineGunRangeBonus') {
      modifiers.machineGunRangeMultiplier =
        (modifiers.machineGunRangeMultiplier ?? 1.0) + scaledValue;
      modifiers.machineGunDamageMultiplier =
        (modifiers.machineGunDamageMultiplier ?? 1.0) + 0.12 * scale;
    } else if (card.effectKey === 'bossMachineGunBonus') {
      modifiers.bossMachineGunBonus = (modifiers.bossMachineGunBonus ?? 0) + scaledValue;
    } else if (card.effectKey === 'explosiveCooldownScale') {
      const reduction = (1 - card.effectValue) * scale;
      modifiers.explosiveCooldownMultiplier *= Math.max(0.55, 1 - reduction);
    } else if (card.effectKey === 'rescueMagnetBonus') {
      modifiers.rescueDetectScale += scaledValue;
      modifiers.survivorSpeedScale += scaledValue * 0.64;
    } else if (card.effectKey === 'armorMaxAndHeal') {
      const bonusArmor = Math.round(scaledValue);
      if ((vehicle.maximumArmorPlates ?? 0) > 0) {
        vehicle.maximumArmorPlates += bonusArmor;
        vehicle.armorPlates = Math.min(
          vehicle.maximumArmorPlates,
          vehicle.armorPlates + bonusArmor + 10,
        );
        vehicle.hitPoints = Math.min(vehicle.maximumHitPoints, vehicle.hitPoints + 15);
      } else {
        vehicle.maximumHitPoints += bonusArmor;
        vehicle.hitPoints = Math.min(vehicle.maximumHitPoints, vehicle.hitPoints + bonusArmor + 10);
      }
    } else if (card.effectKey === 'killCooldownRefundAdd') {
      modifiers.bonusKillCooldownRefundSeconds += scaledValue;
    } else if (card.effectKey === 'explosivePowerBonus') {
      modifiers.explosiveDamageMultiplier += scaledValue;
      modifiers.explosiveRadiusMultiplier += scaledValue * 0.6;
      modifiers.meleeRamDamageMultiplier =
        (modifiers.meleeRamDamageMultiplier ?? 1.0) + scaledValue;
    } else if (card.effectKey === 'clusterBonusFragments') {
      modifiers.bonusClusterFragments =
        (modifiers.bonusClusterFragments ?? 0) + Math.round(card.effectValue);
    } else if (card.effectKey === 'overchargePowerBonus') {
      modifiers.coreOverchargeDamageBonus =
        (modifiers.coreOverchargeDamageBonus ?? 0) + scaledValue;
    } else if (card.effectKey === 'missileChargesAdd') {
      vehicle.missileCharges = (vehicle.missileCharges ?? 0) + Math.round(card.effectValue);
    } else if (card.effectKey === 'speedAndRamBonus') {
      modifiers.speedBonusMultiplier = (modifiers.speedBonusMultiplier ?? 1.0) + scaledValue;
      modifiers.meleeRamDamageMultiplier =
        (modifiers.meleeRamDamageMultiplier ?? 1.0) + 0.3 * scale;
    } else if (card.effectKey === 'meleeRamDamageAdd') {
      modifiers.meleeRamDamageMultiplier =
        (modifiers.meleeRamDamageMultiplier ?? 1.0) + scaledValue;
    } else if (card.effectKey === 'damageReductionBonus') {
      modifiers.incomingDamageReduction = Math.min(
        0.55,
        (modifiers.incomingDamageReduction ?? 0) + scaledValue,
      );
    } else if (card.effectKey === 'hullMaxAndRepair') {
      const bonusHull = Math.round(scaledValue);
      vehicle.maximumHitPoints += bonusHull;
      vehicle.hitPoints = Math.min(vehicle.maximumHitPoints, vehicle.hitPoints + bonusHull + 10);
    } else if (card.effectKey === 'passengerDamageAura') {
      modifiers.passengerDamageBonusPerSurvivor =
        (modifiers.passengerDamageBonusPerSurvivor ?? 0) + scaledValue;
    } else if (card.effectKey === 'roomClearArmorRepair') {
      modifiers.roomClearArmorRepair =
        (modifiers.roomClearArmorRepair ?? 0) + Math.round(scaledValue);
    } else if (card.effectKey === 'missilePowerBonus') {
      modifiers.missileDamageMultiplier =
        (modifiers.missileDamageMultiplier ?? 1.0) + scaledValue;
      vehicle.missileCharges = (vehicle.missileCharges ?? 0) + 1;
    } else if (card.effectKey === 'duoBulletGrenade') {
      modifiers.duoBulletGrenadeActive = true;
    } else if (card.effectKey === 'duoLaserSpotter') {
      modifiers.machineGunDamageMultiplier =
        (modifiers.machineGunDamageMultiplier ?? 1.0) + 0.45;
      modifiers.machineGunCooldownMultiplier =
        (modifiers.machineGunCooldownMultiplier ?? 1.0) * 0.82;
    } else if (card.effectKey === 'duoMobileBastion') {
      modifiers.duoMobileBastionActive = true;
      modifiers.explosiveDamageMultiplier += 0.35;
    } else if (card.effectKey === 'duoRedCloakAegis') {
      modifiers.duoRedCloakAegisActive = true;
    }

    return { applied: true, card, stackLevel: nextStackLevel };
  }
}
