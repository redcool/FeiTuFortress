/**
 * 游戏状态工厂。
 * 原因：将关卡初始状态的装配逻辑独立成纯数据工厂，便于开局、重开与单元测试复用。
 */
import { ENVIRONMENT_RULES, RESCUE_RULES } from '../generated/GameTuning.js';
import { findEnemyDefinitionById } from '../generated/EnemyCatalog.js';
import { findLevelByIndex } from '../generated/LevelCatalog.js';
import { DEFAULT_VEHICLE_ID, findVehicleById } from '../generated/VehicleCatalog.js';

export class GameStateFactory {
  /**
   * 根据关卡索引与载具编号构建完整的初始战局状态。
   * @param {number} levelIndex - 关卡索引（从 0 开始）。
   * @param {string} [vehicleId] - 玩家选择的 719 载具编号。
   * @returns {Record<string, unknown>} 可直接进入模拟循环的战局状态对象。
   */
  createMissionState(levelIndex, vehicleId = DEFAULT_VEHICLE_ID) {
    const levelDefinition = findLevelByIndex(levelIndex);
    const vehicleProfile = findVehicleById(vehicleId);

    return {
      phase: 'ready',
      elapsedSeconds: 0,
      serialCounter: 1,
      levelIndex,
      levelDefinition,
      score: 0,
      enemiesDestroyedCount: 0,
      totalSurvivorsInLevel: this.countTotalSurvivors(levelDefinition.prisonCamps),
      rescuedSurvivorsCount: 0,
      pendingBannerText: levelDefinition.nameZh,
      pendingBannerRemainingSeconds: 2.8,
      pendingUpgradeChoices: [],
      vehicle: this.createVehicleState(levelDefinition, vehicleProfile),
      obstacles: this.createObstacleStates(levelDefinition.obstacles),
      explosiveBarrels: this.createBarrelStates(levelDefinition.explosiveBarrels),
      prisonCamps: this.createPrisonCampStates(levelDefinition.prisonCamps),
      extractionPads: this.createExtractionPadStates(levelDefinition.extractionPads),
      survivors: [],
      enemies: this.createEnemyStates(levelDefinition.enemies),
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
   * 构建玩家载具初始状态。
   * @param {Record<string, any>} levelDefinition - 关卡定义。
   * @param {Record<string, any>} vehicleProfile - 载具配置。
   * @returns {Record<string, unknown>} 载具运行时状态。
   */
  createVehicleState(levelDefinition, vehicleProfile) {
    return {
      profile: vehicleProfile,
      positionX: levelDefinition.spawnPoint.positionX,
      positionZ: levelDefinition.spawnPoint.positionZ,
      velocityX: 0,
      velocityZ: 0,
      headingRadians: 0,
      aimDirectionX: 0,
      aimDirectionZ: -1,
      hitPoints: vehicleProfile.maximumHitPoints,
      maximumHitPoints: vehicleProfile.maximumHitPoints,
      invulnerableRemainingSeconds: 0,
      machineGunCooldownRemainingSeconds: 0,
      explosiveCooldownRemainingSeconds: 0,
      explosiveWeaponLevel: 1,
      stationarySeconds: 0,
      isBracingStationary: false,
      explosiveOvercharged: false,
      lockedMachineGunTarget: null,
      lockedExplosiveTarget: null,
      upgradeStacks: {},
      tacticalModifiers: {
        machineGunProjectileCount: 1,
        explosiveCooldownMultiplier: 1.0,
        explosiveDamageMultiplier: 1.0,
        explosiveRadiusMultiplier: 1.0,
        rescueDetectScale: 1.0,
        survivorSpeedScale: 1.0,
        bonusKillCooldownRefundSeconds: 0,
      },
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
   * 根据关卡敌军部署表实例化所有天启机械单位。
   * @param {Array<{ enemyTypeId: string, positionX: number, positionZ: number }>} enemySpawns - 敌军部署表。
   * @returns {Array<Record<string, unknown>>} 敌军运行时列表。
   */
  createEnemyStates(enemySpawns) {
    return enemySpawns.map((spawnEntry, index) => {
      const definition = findEnemyDefinitionById(spawnEntry.enemyTypeId);
      return {
        id: `enemy_${index + 1}`,
        enemyTypeId: spawnEntry.enemyTypeId,
        nameZh: definition.nameZh,
        behavior: definition.behavior,
        definition,
        originPositionX: spawnEntry.positionX,
        originPositionZ: spawnEntry.positionZ,
        positionX: spawnEntry.positionX,
        positionZ: spawnEntry.positionZ,
        headingRadians: Math.PI,
        hitPoints: definition.maximumHitPoints,
        maximumHitPoints: definition.maximumHitPoints,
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
