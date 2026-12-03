/**
 * 游戏状态工厂。
 * 原因：将关卡初始状态的装配逻辑独立成纯数据工厂，便于开局、重开与单元测试复用。
 */
import { ENVIRONMENT_RULES, RESCUE_RULES, ROGUELITE_RULES } from '../generated/GameTuning.js';
import { findEnemyDefinitionById } from '../generated/EnemyCatalog.js';
import { findLevelByIndex } from '../generated/LevelCatalog.js';
import { DEFAULT_VEHICLE_ID, findVehicleById } from '../generated/VehicleCatalog.js';

export class GameStateFactory {
  /**
   * 根据关卡索引与载具编号构建完整的初始战局状态（支持经典战区与 Roguelite 房间定义）。
   * @param {number} levelIndex - 关卡索引（从 0 开始）。
   * @param {string} [vehicleId] - 玩家选择的 719 载具编号。
   * @param {{ customLevelDefinition?: Record<string, any> | null, garageSnapshot?: Record<string, any> | null, carryOverVehicle?: Record<string, any> | null, gameMode?: 'classic' | 'roguelite' }} [options] - 扩展装配参数。
   * @returns {Record<string, any>} 可直接进入模拟循环的战局状态对象。
   */
  createMissionState(levelIndex, vehicleId = DEFAULT_VEHICLE_ID, options = {}) {
    const levelDefinition = options.customLevelDefinition ?? findLevelByIndex(levelIndex);
    const vehicleProfile = findVehicleById(vehicleId);
    const gameMode = options.gameMode ?? 'classic';

    return {
      phase: 'ready',
      gameMode,
      elapsedSeconds: 0,
      serialCounter: 1,
      levelIndex,
      levelDefinition,
      score: options.carryOverVehicle?.score ?? 0,
      enemiesDestroyedCount: 0,
      totalSurvivorsInLevel: this.countTotalSurvivors(levelDefinition.prisonCamps),
      rescuedSurvivorsCount: 0,
      roomCleared: false,
      roomRescuedCount: 0,
      groundPedestals: [],
      routeGates: [],
      pendingBannerText: levelDefinition.nameZh,
      pendingBannerRemainingSeconds: 2.8,
      pendingUpgradeChoices: [],
      vehicle: this.createVehicleState(
        levelDefinition,
        vehicleProfile,
        options.garageSnapshot ?? null,
        options.carryOverVehicle ?? null,
      ),
      obstacles: this.createObstacleStates(levelDefinition.obstacles),
      explosiveBarrels: this.createBarrelStates(levelDefinition.explosiveBarrels),
      prisonCamps: this.createPrisonCampStates(levelDefinition.prisonCamps),
      extractionPads: this.createExtractionPadStates(levelDefinition.extractionPads),
      survivors: [],
      enemies: this.createEnemyStates(
        levelDefinition.enemies,
        levelDefinition.enemyHealthScale ?? 1.0,
        levelDefinition.chapterBossNameZh ?? null,
      ),
      projectiles: [],
      explosions: [],
      events: [],
    };
  }

  /**
   * 统计本关所有拘押所内的幸存者总数。
   * @param {Array<{ regularSurvivorCount: number, includesCaptain: boolean }>} prisonCamps - 拘押所列表。
   * @returns {number} 幸存者总数。
   */
  countTotalSurvivors(prisonCamps) {
    return prisonCamps.reduce(
      (accumulator, prisonCamp) =>
        accumulator + prisonCamp.regularSurvivorCount + (prisonCamp.includesCaptain ? 1 : 0),
      0,
    );
  }

  /**
   * 构建玩家载具初始状态（支持接入基地三线加成、外挂装甲板、大炮/近战槽、导弹次数与跨房继承）。
   * @param {Record<string, any>} levelDefinition - 关卡或房间定义。
   * @param {Record<string, any>} vehicleProfile - 载具配置。
   * @param {Record<string, any> | null} [garageSnapshot] - 基地档案快照（经典模式为 null）。
   * @param {Record<string, any> | null} [carryOverVehicle] - 跨房间继承的载具状态。
   * @returns {Record<string, any>} 载具运行时状态。
   */
  createVehicleState(levelDefinition, vehicleProfile, garageSnapshot = null, carryOverVehicle = null) {
    const bonuses = garageSnapshot?.bonuses ?? null;
    const baseArmorMax = garageSnapshot
      ? ROGUELITE_RULES.defaultArmorPlates + (bonuses?.startingArmorPlatesBonus ?? 0)
      : 0;
    const maximumArmorPlates = carryOverVehicle?.maximumArmorPlates ?? baseArmorMax;
    const startingArmorPlates = carryOverVehicle
      ? Math.min(maximumArmorPlates, carryOverVehicle.armorPlates + (bonuses?.roomArmorRegen ?? 0))
      : baseArmorMax;

    const baseModifiers = {
      machineGunProjectileCount: 1,
      machineGunCooldownMultiplier: 1.0,
      machineGunDamageMultiplier: 1.0 + (bonuses?.machineGunDamageBonus ?? 0),
      machineGunRangeMultiplier: 1.0,
      bossMachineGunBonus: 0,
      explosiveCooldownMultiplier: Math.max(0.45, 1.0 - (bonuses?.heavyCooldownReduction ?? 0)),
      explosiveDamageMultiplier: 1.0 + (bonuses?.explosiveDamageBonus ?? 0),
      explosiveRadiusMultiplier: 1.0,
      bonusClusterFragments: 0,
      rescueDetectScale: 1.0 + (bonuses?.rescueEfficiencyBonus ?? 0),
      survivorSpeedScale: 1.0 + (bonuses?.rescueEfficiencyBonus ?? 0) * 0.65,
      bonusKillCooldownRefundSeconds: 0,
      meleeRamDamageMultiplier: 1.0 + (bonuses?.meleeRamBonus ?? 0),
      speedBonusMultiplier: 1.0,
      incomingDamageReduction: 0,
      passengerDamageBonusPerSurvivor: 0,
      roomClearArmorRepair: 0,
      missileDamageMultiplier: 1.0,
      coreOverchargeDamageBonus: bonuses?.coreOverchargeDamageBonus ?? 0,
      turboDurationSeconds: 2.0 + (bonuses?.turboDurationBonus ?? 0),
      duoBulletGrenadeActive: false,
      duoMobileBastionActive: false,
      duoRedCloakAegisActive: false,
    };

    return {
      profile: vehicleProfile,
      positionX: levelDefinition.spawnPoint.positionX,
      positionZ: levelDefinition.spawnPoint.positionZ,
      velocityX: 0,
      velocityZ: 0,
      headingRadians: 0,
      aimDirectionX: 0,
      aimDirectionZ: -1,
      hitPoints: carryOverVehicle?.hitPoints ?? vehicleProfile.maximumHitPoints,
      maximumHitPoints: carryOverVehicle?.maximumHitPoints ?? vehicleProfile.maximumHitPoints,
      armorPlates: startingArmorPlates,
      maximumArmorPlates,
      emergencyRevivesRemaining:
        carryOverVehicle?.emergencyRevivesRemaining ?? Math.floor(bonuses?.emergencyReviveCharges ?? 0),
      primaryHeavySlot:
        carryOverVehicle?.primaryHeavySlot ?? garageSnapshot?.primaryHeavySlot ?? 'cannon',
      missileCharges: carryOverVehicle?.missileCharges ?? ROGUELITE_RULES.missileDefaultCharges,
      missileCooldownRemainingSeconds: 0,
      missileAutoFire: garageSnapshot?.missileAutoFire ?? false,
      meleeRamCooldownRemainingSeconds: 0,
      turboBoostRemainingSeconds: 0,
      loadSpeedMultiplier: garageSnapshot?.loadPreview?.speedMultiplier ?? 1.0,
      loadUsedTons: garageSnapshot?.loadPreview?.usedTons ?? 0,
      loadCapacityTons: garageSnapshot?.loadPreview?.capacityTons ?? 10,
      overloaded: Boolean(garageSnapshot?.loadPreview?.overloaded),
      invulnerableRemainingSeconds: 0,
      machineGunCooldownRemainingSeconds: 0,
      machineGunShotsFiredCount: 0,
      bastionPulseCooldownSeconds: 0,
      explosiveCooldownRemainingSeconds: 0,
      explosiveWeaponLevel: carryOverVehicle?.explosiveWeaponLevel ?? 1,
      stationarySeconds: 0,
      isBracingStationary: false,
      explosiveOvercharged: false,
      lockedMachineGunTarget: null,
      lockedExplosiveTarget: null,
      lockedMissileTarget: null,
      upgradeStacks: carryOverVehicle ? { ...carryOverVehicle.upgradeStacks } : {},
      tacticalModifiers: carryOverVehicle
        ? { ...carryOverVehicle.tacticalModifiers }
        : baseModifiers,
      carriedSurvivors: [],
      unloadTimerSeconds: 0,
      tiltRollRadians: 0,
      tiltPitchRadians: 0,
    };
  }

  /**
   * 复制静态障碍物配置为运行时列表。
   * @param {Array<Record<string, unknown>>} obstacleDefinitions - 障碍物原始配置。
   * @returns {Array<Record<string, unknown>>} 障碍物运行时列表。
   */
  createObstacleStates(obstacleDefinitions) {
    return obstacleDefinitions.map(obstacle => ({
      ...obstacle,
    }));
  }

  /**
   * 构建可引爆油桶状态列表。
   * @param {Array<{ id: string, positionX: number, positionZ: number }>} barrelDefinitions - 油桶配置。
   * @returns {Array<Record<string, unknown>>} 油桶运行时列表。
   */
  createBarrelStates(barrelDefinitions) {
    return barrelDefinitions.map(barrel => ({
      id: barrel.id,
      positionX: barrel.positionX,
      positionZ: barrel.positionZ,
      collisionRadius: 0.95,
      hitPoints: ENVIRONMENT_RULES.explosiveBarrelHitPoints,
      destroyed: false,
    }));
  }

  /**
   * 构建天启拘押所状态列表。
   * @param {Array<Record<string, any>>} prisonCampDefinitions - 拘押所配置。
   * @returns {Array<Record<string, unknown>>} 拘押所运行时列表。
   */
  createPrisonCampStates(prisonCampDefinitions) {
    return prisonCampDefinitions.map(prisonCamp => ({
      id: prisonCamp.id,
      positionX: prisonCamp.positionX,
      positionZ: prisonCamp.positionZ,
      width: 5.0,
      depth: 4.2,
      collisionRadius: 2.6,
      hitPoints: ENVIRONMENT_RULES.prisonCampHitPoints,
      maximumHitPoints: ENVIRONMENT_RULES.prisonCampHitPoints,
      regularSurvivorCount: prisonCamp.regularSurvivorCount,
      includesCaptain: Boolean(prisonCamp.includesCaptain),
      destroyed: false,
    }));
  }

  /**
   * 构建 719 撤离坪状态列表。
   * @param {Array<{ id: string, labelZh: string, positionX: number, positionZ: number }>} padDefinitions - 撤离坪配置。
   * @returns {Array<Record<string, unknown>>} 撤离坪运行时列表。
   */
  createExtractionPadStates(padDefinitions) {
    return padDefinitions.map(extractionPad => ({
      ...extractionPad,
      activePulseSeconds: 0,
      chopperActive: false,
      chopperAltitude: RESCUE_RULES.helicopterCruiseAltitude,
      chopperRotorAngleRadians: 0,
    }));
  }

  /**
   * 根据关卡敌军部署表实例化所有天启机械单位（支持多章节血量递增与专属 BOSS 名称）。
   * @param {Array<{ enemyTypeId: string, positionX: number, positionZ: number }>} enemySpawns - 敌军部署表。
   * @param {number} [healthScale] - 章节/房间深度血量倍率。
   * @param {string | null} [chapterBossNameZh] - 本章专属关底 BOSS 中文名。
   * @returns {Array<Record<string, unknown>>} 敌军运行时列表。
   */
  createEnemyStates(enemySpawns, healthScale = 1.0, chapterBossNameZh = null) {
    return enemySpawns.map((spawnEntry, index) => {
      const definition = findEnemyDefinitionById(spawnEntry.enemyTypeId);
      const scaledMaxHp = Math.max(10, Math.round(definition.maximumHitPoints * healthScale));
      const resolvedName =
        definition.behavior === 'fortress_boss' && chapterBossNameZh
          ? chapterBossNameZh
          : definition.nameZh;
      return {
        id: `enemy_${index + 1}`,
        enemyTypeId: spawnEntry.enemyTypeId,
        nameZh: resolvedName,
        behavior: definition.behavior,
        definition,
        originPositionX: spawnEntry.positionX,
        originPositionZ: spawnEntry.positionZ,
        positionX: spawnEntry.positionX,
        positionZ: spawnEntry.positionZ,
        headingRadians: Math.PI,
        hitPoints: scaledMaxHp,
        maximumHitPoints: scaledMaxHp,
        collisionRadius: definition.collisionRadius,
        attackCooldownRemainingSeconds: 0.6 + (index % 3) * 0.25,
        summonCooldownRemainingSeconds: definition.summonCooldownSeconds ?? 0,
        patrolDirection: index % 2 === 0 ? 1 : -1,
        hitFlashRemainingSeconds: 0,
        activated: false,
        destroyed: false,
      };
    });
  }
}
