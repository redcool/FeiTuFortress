/**
 * 游戏核心流程编排器（Orchestrator）。
 * 原因：严格遵循集中流程调度原则，所有子模块仅由本编排器协调调用，禁止子模块间互相直接调用。
 */
import {
  ROGUELITE_RULES,
  SCORING_RULES,
  SIMULATION_RULES,
  WEAPON_RULES,
} from '../generated/GameTuning.js';
import { LEVEL_COUNT } from '../generated/LevelCatalog.js';
import { DEFAULT_VEHICLE_ID } from '../generated/VehicleCatalog.js';
import { AutoTargetingSystem } from '../combat/AutoTargetingSystem.js';
import { CombatSystem } from '../combat/CombatSystem.js';
import { TacticalUpgradeSystem } from '../combat/TacticalUpgradeSystem.js';
import { EnemySystem } from '../enemies/EnemySystem.js';
import { StructuredLogger } from '../logging/StructuredLogger.js';
import { RescueSystem } from '../rescue/RescueSystem.js';
import { VehicleController } from '../vehicle/VehicleController.js';
import { BattlefieldMap } from '../world/BattlefieldMap.js';
import { RoomInteractionSystem } from '../world/RoomInteractionSystem.js';
import { BaseGarageSystem } from './BaseGarageSystem.js';
import { GameStateFactory } from './GameStateFactory.js';
import { RunCheckpointStorage } from './RunCheckpointStorage.js';
import { RunDirector } from './RunDirector.js';

export class GameOrchestrator {
  /**
   * 构造流程编排器并装配全部无头核心子系统。
   * @param {{ silentLogs?: boolean, initialLevelIndex?: number, initialVehicleId?: string, gameMode?: 'classic' | 'roguelite', ignoreStorage?: boolean }} [options] - 初始化选项。
   */
  constructor(options = {}) {
    this.logger = new StructuredLogger('GameOrchestrator', {
      silent: Boolean(options.silentLogs),
    });
    this.stateFactory = new GameStateFactory();
    this.battlefieldMap = new BattlefieldMap();
    this.vehicleController = new VehicleController();
    this.autoTargetingSystem = new AutoTargetingSystem();
    this.combatSystem = new CombatSystem();
    this.tacticalUpgradeSystem = new TacticalUpgradeSystem();
    this.rescueSystem = new RescueSystem();
    this.enemySystem = new EnemySystem();
    this.baseGarageSystem = new BaseGarageSystem({
      ignoreStorage: Boolean(options.ignoreStorage),
    });
    this.runCheckpointStorage = new RunCheckpointStorage({
      ignoreStorage: Boolean(options.ignoreStorage),
    });
    this.runDirector = new RunDirector();
    this.roomInteractionSystem = new RoomInteractionSystem();

    this.gameMode = options.gameMode ?? 'classic';
    this.selectedLevelIndex = options.initialLevelIndex ?? 0;
    this.selectedVehicleId = options.initialVehicleId ?? DEFAULT_VEHICLE_ID;
    this.runState = null;
    this.lastRunSettlement = null;

    /** @type {Array<(event: Record<string, any>) => void>} */
    this.eventListeners = [];

    this.missionState = this.buildFreshMissionState('ready');
  }

  /**
   * 切换游戏模式（Roguelite 8 房闯关 / 经典 5 战区）。
   * @param {'roguelite' | 'classic'} mode - 目标游戏模式。
   * @returns {Record<string, any>} 重置后的战局状态。
   */
  switchGameMode(mode) {
    this.gameMode = mode === 'roguelite' ? 'roguelite' : 'classic';
    return this.resetMission('ready');
  }

  /**
   * 获取 719 地下基地档案与实时负载快照。
   * @returns {Record<string, any>}
   */
  getGarageSnapshot() {
    const checkpoint = this.runCheckpointStorage.loadCheckpoint();
    return {
      ...this.baseGarageSystem.getSnapshot(),
      vehicles: this.baseGarageSystem.listVehiclesForDisplay(),
      energyCores: this.baseGarageSystem.listEnergyCoresForDisplay(),
      coreUpgradeStatus: this.baseGarageSystem.getEquippedCoreUpgradeStatus(),
      lastRunSettlement: this.lastRunSettlement,
      hasNextChapter: this.runDirector.hasNextChapter(this.runState),
      checkpointSummary: checkpoint
        ? {
            chapterNameZh: checkpoint.runState.chapterNameZh,
            roomNumber: checkpoint.runState.currentRoomNumber,
            totalRooms: checkpoint.runState.totalRooms,
            vehicleId: checkpoint.vehicleId,
          }
        : null,
    };
  }

  /**
   * 基地操作：永久购买未拥有的 719 战车底盘。
   * @param {string} vehicleId - 目标载具编号。
   * @returns {{ purchased: boolean, reason: string }}
   */
  purchaseVehicle(vehicleId) {
    const result = this.baseGarageSystem.purchaseVehicle(vehicleId);
    if (result.purchased) {
      this.selectedVehicleId = vehicleId;
      if (this.missionState.phase === 'ready') {
        this.resetMission('ready');
      }
    }
    return result;
  }

  /**
   * 基地操作：零门槛租用高阶战车（单局结算自动扣除 35% 合金税）。
   * @param {string} vehicleId - 目标载具编号。
   * @returns {{ rented: boolean, vehicleId: string }}
   */
  rentAndSelectVehicle(vehicleId) {
    const result = this.baseGarageSystem.rentVehicleForNextRun(vehicleId);
    this.selectedVehicleId = vehicleId;
    if (this.missionState.phase === 'ready') {
      this.resetMission('ready');
    }
    return result;
  }

  /**
   * 基地操作：消耗合金修复从精英房缴获的残破战车。
   * @param {string} vehicleId - 残破战车编号。
   * @returns {{ repaired: boolean, reason: string }}
   */
  repairWreckedVehicle(vehicleId) {
    const result = this.baseGarageSystem.repairWreckedVehicle(vehicleId);
    if (result.repaired) {
      this.selectedVehicleId = vehicleId;
      if (this.missionState.phase === 'ready') {
        this.resetMission('ready');
      }
    }
    return result;
  }

  /**
   * 基地操作：消耗粘结细胞与合金培育唯一生物科技战车。
   * @param {string} vehicleId - 生物科技战车编号。
   * @returns {{ bred: boolean, reason: string }}
   */
  breedBioVehicle(vehicleId) {
    const result = this.baseGarageSystem.breedBioVehicle(vehicleId);
    if (result.bred) {
      this.selectedVehicleId = vehicleId;
      if (this.missionState.phase === 'ready') {
        this.resetMission('ready');
      }
    }
    return result;
  }

  /**
   * 从本地断点继续上一次未打完的 Roguelite 战局。
   * @returns {boolean} 是否成功恢复断点。
   */
  resumeRunFromCheckpoint() {
    const checkpoint = this.runCheckpointStorage.loadCheckpoint();
    if (!checkpoint) {
      return false;
    }
    this.gameMode = 'roguelite';
    this.selectedVehicleId = checkpoint.vehicleId ?? this.selectedVehicleId;
    this.runState = checkpoint.runState;
    const roomDefinition = this.runDirector.buildCurrentRoomLevelDefinition(this.runState);
    const garageSnapshot = this.baseGarageSystem.getSnapshot();
    this.missionState = this.stateFactory.createMissionState(0, this.selectedVehicleId, {
      customLevelDefinition: roomDefinition,
      garageSnapshot,
      carryOverVehicle: checkpoint.carryOverVehicle,
      gameMode: 'roguelite',
    });
    this.missionState.phase = 'playing';
    this.syncVehicleLoadState();
    this.dispatchEvent({
      kind: 'room_transitioned',
      roomNumber: this.runState.currentRoomNumber,
      levelId: roomDefinition.id,
    });
    return true;
  }

  /**
   * 击败当前章关底 BOSS 后，携全部强化构筑直接突入下一大章第 1 房。
   * @returns {boolean} 是否成功进入下一章。
   */
  continueToNextRogueliteChapter() {
    if (this.gameMode !== 'roguelite' || !this.runState) {
      return false;
    }
    const previousVehicle = this.missionState.vehicle;
    const carryOver = this.captureVehicleCarryOver(previousVehicle);
    const advanced = this.runDirector.advanceToNextChapter(this.runState);
    if (!advanced) {
      return false;
    }
    const nextRoomDefinition = this.runDirector.buildCurrentRoomLevelDefinition(this.runState);
    const garageSnapshot = this.baseGarageSystem.getSnapshot();
    this.missionState = this.stateFactory.createMissionState(0, this.selectedVehicleId, {
      customLevelDefinition: nextRoomDefinition,
      garageSnapshot,
      carryOverVehicle: carryOver,
      gameMode: 'roguelite',
    });
    this.missionState.phase = 'playing';
    this.syncVehicleLoadState();
    this.saveCurrentRunCheckpoint();
    this.dispatchEvent({
      kind: 'room_transitioned',
      roomNumber: this.runState.currentRoomNumber,
      levelId: nextRoomDefinition.id,
    });
    return true;
  }

  /**
   * 基地操作：消耗合金升级三线改造项（武器 / 装备 / 动力）。
   * @param {string} upgradeId - 改造项编号。
   * @returns {{ upgraded: boolean, newLevel: number, reason: string }}
   */
  upgradeBaseItem(upgradeId) {
    const result = this.baseGarageSystem.upgradeBaseItem(upgradeId);
    if (result.upgraded && this.missionState.phase === 'ready') {
      this.resetMission('ready');
    }
    return result;
  }

  /**
   * 基地操作：解锁或切换装配能量核心。
   * @param {string} coreId - 能量核心编号。
   * @returns {{ success: boolean, equippedCoreId: string, reason: string }}
   */
  unlockOrEquipEnergyCore(coreId) {
    const result = this.baseGarageSystem.unlockOrEquipEnergyCore(coreId);
    if (result.success && this.missionState.phase === 'ready') {
      this.resetMission('ready');
    }
    return result;
  }

  /**
   * 基地操作：消耗合金与当前核心对应燃料升级能量核心等级。
   * @returns {{ upgraded: boolean, newLevel: number, reason: string }}
   */
  upgradeEquippedEnergyCore() {
    const result = this.baseGarageSystem.upgradeEquippedEnergyCore();
    if (result.upgraded && this.missionState.phase === 'ready') {
      this.resetMission('ready');
    }
    return result;
  }

  /**
   * 基地操作：切换主重装槽位（大炮槽 cannon 与近战冲撞槽 melee 互斥）。
   * @param {'cannon' | 'melee'} slotMode - 目标槽位。
   * @returns {'cannon' | 'melee'}
   */
  setPrimaryHeavySlot(slotMode) {
    const updated = this.baseGarageSystem.setPrimaryHeavySlot(slotMode);
    if (this.missionState.phase === 'ready') {
      this.resetMission('ready');
    }
    return updated;
  }

  /**
   * 切换导弹槽自动托管 / 手动大招模式（可于基地或战中随时切换）。
   * @param {boolean} enabled - 是否启用自动托管。
   * @returns {boolean}
   */
  setMissileAutoFire(enabled) {
    const updated = this.baseGarageSystem.setMissileAutoFire(enabled);
    this.missionState.vehicle.missileAutoFire = updated;
    return updated;
  }

  /**
   * 手动触发生存优先追踪导弹齐射（锁定场上威胁度最高的活体敌军）。
   * @returns {boolean} 是否成功发射。
   */
  triggerMissileSalvo() {
    if (this.missionState.phase !== 'playing') {
      return false;
    }
    const threatTarget =
      this.missionState.vehicle.lockedMissileTarget ??
      this.autoTargetingSystem.selectHighestThreatEnemy(this.missionState);
    const missileEvent = this.combatSystem.tryFireMissileSalvo(this.missionState, threatTarget);
    if (!missileEvent) {
      return false;
    }
    this.setMissionBanner(
      `追踪导弹齐射！锁定最高危目标【${missileEvent.targetNameZh}】（余 ${missileEvent.remainingCharges} 发）`,
      1.8,
    );
    this.dispatchEvent(missileEvent);
    return true;
  }

  /**
   * 按当前游戏模式构建全新战局状态。
   * @param {'ready' | 'playing'} targetPhase - 初始阶段。
   * @returns {Record<string, any>}
   */
  buildFreshMissionState(targetPhase) {
    if (this.gameMode === 'roguelite') {
      this.runState = this.runDirector.createChapterRun(0);
      const roomLevelDefinition = this.runDirector.buildCurrentRoomLevelDefinition(this.runState);
      const garageSnapshot = this.baseGarageSystem.getSnapshot();
      const state = this.stateFactory.createMissionState(0, this.selectedVehicleId, {
        customLevelDefinition: roomLevelDefinition,
        garageSnapshot,
        gameMode: 'roguelite',
      });
      state.phase = targetPhase;
      this.syncVehicleLoadState(state);
      return state;
    }

    this.runState = null;
    const state = this.stateFactory.createMissionState(
      this.selectedLevelIndex,
      this.selectedVehicleId,
      { gameMode: 'classic' },
    );
    state.phase = targetPhase;
    return state;
  }

  /**
   * 按《重装机兵》一体化负载规则实时同步载具的当前总吨位、额定上限与移速倍率。
   * @param {Record<string, any>} [state] - 目标战局状态，默认当前 missionState。
   * @returns {void}
   */
  syncVehicleLoadState(state = this.missionState) {
    if (state.gameMode !== 'roguelite') {
      return;
    }
    const vehicle = state.vehicle;
    const loadSummary = this.baseGarageSystem.computeLoadSummary({
      primaryHeavySlot: vehicle.primaryHeavySlot,
      armorPlates: vehicle.armorPlates,
      carriedSurvivorCount: vehicle.carriedSurvivors.length,
    });
    vehicle.loadUsedTons = loadSummary.usedTons;
    vehicle.loadCapacityTons = loadSummary.capacityTons;
    vehicle.loadSpeedMultiplier = loadSummary.speedMultiplier;
    vehicle.overloaded = loadSummary.overloaded;
  }

  /**
   * 注册外部表现层事件监听器（供渲染、音效、HUD 订阅，保持模拟层纯净）。
   * @param {(event: Record<string, any>) => void} listener - 事件回调函数。
   * @returns {void}
   */
  subscribeEvent(listener) {
    this.eventListeners.push(listener);
  }

  /**
   * 切换备选战区并重新初始化待命状态。
   * @param {number} levelIndex - 目标关卡索引。
   * @returns {Record<string, any>} 重置后的战局状态。
   */
  selectLevel(levelIndex) {
    this.selectedLevelIndex = Math.max(0, Math.min(LEVEL_COUNT - 1, levelIndex));
    return this.resetMission('ready');
  }

  /**
   * 切换备选 719 载具并重新初始化待命状态。
   * @param {string} vehicleId - 目标载具编号。
   * @returns {Record<string, any>} 重置后的战局状态。
   */
  selectVehicle(vehicleId) {
    this.selectedVehicleId = vehicleId;
    return this.resetMission('ready');
  }

  /**
   * 重置当前选定战区与载具的战局状态。
   * @param {'ready' | 'playing'} [targetPhase] - 重置后进入的阶段。
   * @returns {Record<string, any>} 新的战局状态。
   */
  resetMission(targetPhase = 'ready') {
    this.missionState = this.buildFreshMissionState(targetPhase);
    this.logger.info('mission_reset', {
      gameMode: this.gameMode,
      levelId: this.missionState.levelDefinition.id,
      vehicleId: this.missionState.vehicle.profile.id,
      targetPhase,
    });
    this.dispatchEvent({ kind: 'mission_reset', levelId: this.missionState.levelDefinition.id });
    return this.missionState;
  }

  /**
   * 正式开始作战（从待命或暂停进入 playing）。
   * @returns {void}
   */
  startMission() {
    if (this.missionState.phase === 'victory' || this.missionState.phase === 'defeat') {
      this.resetMission('playing');
      return;
    }
    this.missionState.phase = 'playing';
    this.logger.info('mission_started', {
      levelId: this.missionState.levelDefinition.id,
      vehicleId: this.missionState.vehicle.profile.id,
    });
    this.dispatchEvent({ kind: 'mission_started' });
  }

  /**
   * 切换暂停与恢复状态。
   * @returns {string} 切换后的当前阶段。
   */
  togglePause() {
    if (this.missionState.phase === 'playing') {
      this.missionState.phase = 'paused';
      this.logger.info('mission_paused');
    } else if (this.missionState.phase === 'paused') {
      this.missionState.phase = 'playing';
      this.logger.info('mission_resumed');
    }
    return this.missionState.phase;
  }

  /**
   * 玩家从三选一空投面板中选定一项战术强化后立即生效并恢复战斗。
   * @param {string} upgradeId - 选中的强化编号。
   * @returns {boolean} 是否成功应用。
   */
  chooseTacticalUpgrade(upgradeId) {
    if (this.missionState.phase !== 'choosing_upgrade') {
      return false;
    }
    const result = this.tacticalUpgradeSystem.applyUpgradeChoice(this.missionState, upgradeId);
    if (!result.applied || !result.card) {
      return false;
    }
    this.missionState.pendingUpgradeChoices = [];
    this.missionState.phase = 'playing';
    this.setMissionBanner(
      `719 战术补给生效：【${result.card.nameZh}】Lv.${result.stackLevel}`,
      2.6,
    );
    this.logger.info('tactical_upgrade_chosen', {
      upgradeId: result.card.id,
      stackLevel: result.stackLevel,
    });
    this.dispatchEvent({
      kind: 'tactical_upgrade_chosen',
      upgradeId: result.card.id,
      stackLevel: result.stackLevel,
    });
    return true;
  }

  /**
   * 通关当前战区后进入下一战区。
   * @returns {Record<string, any>} 下一战局状态。
   */
  advanceToNextLevel() {
    const nextIndex = (this.selectedLevelIndex + 1) % LEVEL_COUNT;
    this.selectedLevelIndex = nextIndex;
    return this.resetMission('playing');
  }

  /**
   * 执行单次固定时间步长的完整战局调度。
   * @param {Record<string, any>} inputSnapshot - 本步输入快照。
   * @param {number} [deltaSeconds] - 步长（秒），默认采用全局固定步长。
   * @returns {Array<Record<string, any>>} 本步触发的全部领域事件。
   */
  stepSimulation(inputSnapshot, deltaSeconds = SIMULATION_RULES.fixedStepSeconds) {
    if (this.missionState.phase !== 'playing') {
      return [];
    }

    const clampedDeltaSeconds = Math.min(
      SIMULATION_RULES.maximumFrameDeltaSeconds,
      Math.max(0, deltaSeconds),
    );
    this.missionState.elapsedSeconds += clampedDeltaSeconds;
    this.missionState.pendingBannerRemainingSeconds = Math.max(
      0,
      this.missionState.pendingBannerRemainingSeconds - clampedDeltaSeconds,
    );

    /** @type {Array<Record<string, any>>} */
    const collectedEvents = [];

    const resolveMovement = (positionX, positionZ, radius) =>
      this.battlefieldMap.resolveCircleMovement(this.missionState, positionX, positionZ, radius);

    // 1. 实时同步能量核心负载并推进玩家载具驾驶移动（生物科技战车附带持续自愈再生）
    if (this.missionState.vehicle.profile.id === 'agency_bio_leviathan') {
      const bioVehicle = this.missionState.vehicle;
      bioVehicle.hitPoints = Math.min(
        bioVehicle.maximumHitPoints,
        bioVehicle.hitPoints + 2.5 * clampedDeltaSeconds,
      );
      if ((bioVehicle.maximumArmorPlates ?? 0) > 0) {
        bioVehicle.armorPlates = Math.min(
          bioVehicle.maximumArmorPlates,
          bioVehicle.armorPlates + 3.0 * clampedDeltaSeconds,
        );
      }
    }
    this.syncVehicleLoadState();
    this.vehicleController.updateVehicle(
      this.missionState,
      inputSnapshot,
      clampedDeltaSeconds,
      resolveMovement,
    );

    // 2. 自动索敌并按槽位发射机枪、大炮/近战冲撞与生存优先导弹
    const { machineGunTarget, explosiveTarget, missileTarget } =
      this.autoTargetingSystem.resolveTargets(this.missionState);
    const turretFocusTarget =
      explosiveTarget && this.missionState.vehicle.explosiveCooldownRemainingSeconds <= 0.25
        ? explosiveTarget
        : (machineGunTarget ?? explosiveTarget ?? missileTarget);
    this.vehicleController.alignTurretToTarget(this.missionState, turretFocusTarget);

    if (machineGunTarget) {
      const gunEvent = this.combatSystem.tryFireMachineGun(this.missionState, machineGunTarget);
      if (gunEvent) {
        collectedEvents.push(gunEvent);
      }
    }
    if (this.missionState.vehicle.primaryHeavySlot === 'melee') {
      const meleeEvents = this.combatSystem.resolveMeleeSawRam(this.missionState);
      collectedEvents.push(...meleeEvents);
    } else if (explosiveTarget) {
      const explosiveEvent = this.combatSystem.tryFireExplosive(
        this.missionState,
        explosiveTarget,
      );
      if (explosiveEvent) {
        collectedEvents.push(explosiveEvent);
      }
    }

    // 导弹自动托管开启时：生存优先，锁定 BOSS/炮台或低防御高压状态自动齐射保命
    if (
      this.missionState.vehicle.missileAutoFire &&
      missileTarget &&
      this.missionState.vehicle.missileCharges > 0
    ) {
      const isUrgentThreat =
        missileTarget.enemy.behavior === 'fortress_boss' ||
        missileTarget.enemy.behavior === 'turret' ||
        missileTarget.distance < 11;
      if (isUrgentThreat) {
        const missileEvent = this.combatSystem.tryFireMissileSalvo(
          this.missionState,
          missileTarget,
        );
        if (missileEvent) {
          collectedEvents.push(missileEvent);
        }
      }
    }

    // 3. 推进所有弹道、移动炮垒脉冲波与爆炸结算
    const bastionEvents = this.combatSystem.updateMobileBastionPulse(
      this.missionState,
      clampedDeltaSeconds,
    );
    collectedEvents.push(...bastionEvents);

    const combatEvents = this.combatSystem.updateCombat(
      this.missionState,
      clampedDeltaSeconds,
      (positionX, positionZ, radius) =>
        this.battlefieldMap.isPointBlockedByStaticGeometry(
          this.missionState,
          positionX,
          positionZ,
          radius,
        ),
    );
    collectedEvents.push(...combatEvents);

    // 4. 推进天启敌军与关底 BOSS 行为
    const enemyEvents = this.enemySystem.updateEnemies(
      this.missionState,
      clampedDeltaSeconds,
      resolveMovement,
    );
    collectedEvents.push(...enemyEvents);

    // 5. 推进幸存者登车与 719 撤离坪卸载
    const rescueEvents = this.rescueSystem.updateRescue(this.missionState, clampedDeltaSeconds);
    collectedEvents.push(...rescueEvents);

    // 6. Roguelite 模式：检测清房落地 3 选 1 底座、整备站服务台与北侧 3 闸门驶入
    if (this.gameMode === 'roguelite' && this.runState) {
      this.evaluateRogueliteRoomClear(collectedEvents);
      const roomInteractionEvents = this.roomInteractionSystem.updateRoomInteractions(
        this.missionState,
        clampedDeltaSeconds,
      );
      collectedEvents.push(...roomInteractionEvents);
    }

    // 7. 由编排器统一解释并串联跨模块领域事件
    this.processCollectedEvents(collectedEvents);

    return collectedEvents;
  }

  /**
   * 集中响应子系统返回的领域事件，执行跨模块联动与胜负判定。
   * @param {Array<Record<string, any>>} collectedEvents - 本步收集的事件数组。
   * @returns {void}
   */
  processCollectedEvents(collectedEvents) {
    for (const domainEvent of collectedEvents) {
      if (domainEvent.kind === 'prison_destroyed') {
        const releasedCount = this.rescueSystem.releaseSurvivorsFromPrison(
          this.missionState,
          domainEvent.prisonCampId,
        );
        this.setMissionBanner(`拘押所已爆破！${releasedCount} 名幸存者突围，速去接应！`, 2.4);
        this.logger.info('prison_destroyed', {
          prisonCampId: domainEvent.prisonCampId,
          releasedCount,
        });
      } else if (domainEvent.kind === 'survivor_boarded') {
        if (domainEvent.isCaptain) {
          const upgrade = this.vehicleController.upgradeExplosiveWeapon(this.missionState);
          const banner = upgrade.upgraded
            ? `红标队长登车！副武器升级为【${upgrade.weaponNameZh}】`
            : '红标队长登车！重炮火力已达最高等级';
          this.setMissionBanner(banner, 2.6);
          this.logger.info('captain_boarded', {
            weaponLevel: upgrade.currentLevel,
            weaponNameZh: upgrade.weaponNameZh,
          });
        }
      } else if (domainEvent.kind === 'survivor_extracted') {
        this.vehicleController.repairVehicleArmor(this.missionState, domainEvent.armorRepair);
        if (this.gameMode === 'roguelite' && this.runState) {
          this.missionState.roomRescuedCount += 1;
          this.runState.runRescuedSurvivors += 1;
          this.runState.runAlloyEarned += 10;
          this.missionState.vehicle.turboBoostRemainingSeconds =
            this.missionState.vehicle.tacticalModifiers?.turboDurationSeconds ?? 2.0;
          // 双系联动《红披风护卫装甲》：每撤离 1 名幸存者永久提升外挂装甲板上限 +15、回复 25 装甲并补 1 发导弹！
          if (this.missionState.vehicle.tacticalModifiers?.duoRedCloakAegisActive) {
            this.missionState.vehicle.maximumArmorPlates += 15;
            this.missionState.vehicle.armorPlates = Math.min(
              this.missionState.vehicle.maximumArmorPlates,
              this.missionState.vehicle.armorPlates + 25,
            );
            this.missionState.vehicle.missileCharges =
              (this.missionState.vehicle.missileCharges ?? 0) + 1;
          }
        }
        if (domainEvent.shouldUpgradeWeapon) {
          const upgrade = this.vehicleController.upgradeExplosiveWeapon(this.missionState);
          if (upgrade.upgraded) {
            this.setMissionBanner(`撤离交付达标！副武器升级为【${upgrade.weaponNameZh}】`, 2.6);
          }
        }
        // 仅经典模式使用暂停弹窗三选一；Roguelite 模式全程零弹窗，统一改用清房地面 3 选 1 底座。
        if (
          this.gameMode === 'classic' &&
          domainEvent.shouldTriggerTacticalChoice &&
          this.missionState.phase === 'playing'
        ) {
          const choices = this.tacticalUpgradeSystem.rollUpgradeChoices(this.missionState);
          if (choices.length > 0) {
            this.missionState.pendingUpgradeChoices = choices;
            this.missionState.phase = 'choosing_upgrade';
            this.logger.info('tactical_upgrade_offered', {
              choiceIds: choices.map(item => item.id),
            });
          }
        }
        this.logger.info('survivor_extracted', {
          rescuedTotal: this.missionState.rescuedSurvivorsCount,
          scoreGain: domainEvent.scoreGain,
        });
      } else if (domainEvent.kind === 'ground_upgrade_picked') {
        const pedestal = domainEvent.pedestal;
        const applied = this.tacticalUpgradeSystem.applyUpgradeChoice(
          this.missionState,
          pedestal.card.id,
          pedestal.card.rarityTier ?? 0,
        );
        if (applied.applied && applied.card) {
          this.setMissionBanner(
            `已拾取【${applied.card.nameZh}】（${pedestal.shortBadgeZh}）— 请驶入北侧战区闸门！`,
            2.8,
          );
          this.dispatchEvent({
            kind: 'tactical_upgrade_chosen',
            upgradeId: applied.card.id,
            stackLevel: applied.stackLevel,
          });
        }
        if (this.runState) {
          const nextRoutes = this.runDirector.generateNextRouteChoices(
            this.runState,
            this.missionState.vehicle,
          );
          this.roomInteractionSystem.openNorthernRouteGates(this.missionState, nextRoutes);
          this.dispatchEvent({ kind: 'route_gates_opened', count: nextRoutes.length });
        }
      } else if (domainEvent.kind === 'depot_pad_triggered') {
        this.handleDepotServicePad(domainEvent.pedestal);
      } else if (domainEvent.kind === 'route_gate_entered') {
        this.transitionToNextRogueliteRoom(domainEvent.route);
        return;
      } else if (domainEvent.kind === 'boss_activated') {
        this.setMissionBanner(
          `警告：${domainEvent.bossNameZh} 已激活！先摧毁两侧重炮塔削弱其护甲！`,
          3.2,
        );
        this.logger.info('boss_activated', { bossNameZh: domainEvent.bossNameZh });
      } else if (domainEvent.kind === 'boss_enraged') {
        this.setMissionBanner(
          `高危警报：${domainEvent.bossNameZh} 进入二阶段狂暴齐射！注意走位躲避弹幕！`,
          3.2,
        );
        this.logger.info('boss_enraged', { bossNameZh: domainEvent.bossNameZh });
      } else if (domainEvent.kind === 'player_hit_requested') {
        const result = this.vehicleController.applyDamageToVehicle(
          this.missionState,
          domainEvent.damage,
        );
        if (result.emergencyRevived) {
          this.setMissionBanner('应急续命核心激活！已紧急修复 40% 耐久并展开护盾！', 2.8);
        }
        if (result.applied) {
          this.dispatchEvent({
            kind: 'player_damaged',
            damage: domainEvent.damage,
            absorbedByArmor: result.absorbedByArmor,
            remainingHitPoints: this.missionState.vehicle.hitPoints,
          });
        }
        if (result.destroyed) {
          this.finishMission('defeat');
        }
      } else if (domainEvent.kind === 'enemy_destroyed') {
        const totalRefund =
          WEAPON_RULES.cooldownTactics.killCooldownRefundSeconds +
          (this.missionState.vehicle.tacticalModifiers?.bonusKillCooldownRefundSeconds ?? 0);
        this.vehicleController.refundExplosiveCooldown(this.missionState, totalRefund);
        if (this.gameMode === 'roguelite' && this.runState) {
          const bonuses = this.baseGarageSystem.computeBaseBonuses();
          this.runState.runAlloyEarned += ROGUELITE_RULES.alloyPerEnemyKill;
          if (Math.random() < 0.25 * bonuses.coreFuelDropMultiplier) {
            this.runState.runFuelEarned += 1;
          }
        }
        if (domainEvent.behavior === 'fortress_boss') {
          this.missionState.score += SCORING_RULES.scorePerLevelCleared;
          this.finishMission('victory');
        }
      }

      this.dispatchEvent(domainEvent);
    }
  }

  /**
   * 评估 Roguelite 当前房间是否已清剿，触发地面 3 选 1 强化空投或第 7 房整备站服务台。
   * @param {Array<Record<string, any>>} collectedEvents - 本步事件输出。
   * @returns {void}
   */
  evaluateRogueliteRoomClear(collectedEvents) {
    if (this.missionState.roomCleared) {
      return;
    }
    const livingEnemyCount = this.missionState.enemies.filter(enemy => !enemy.destroyed).length;
    if (livingEnemyCount > 0) {
      return;
    }

    this.missionState.roomCleared = true;
    const role = this.missionState.levelDefinition.roomRole;

    // 第 7 房安全整备站：直接展开 3 座服务台并同步开启北侧关底 BOSS 大门
    if (role === 'depot') {
      const featuredChoices = this.tacticalUpgradeSystem.rollUpgradeChoices(this.missionState);
      this.roomInteractionSystem.spawnDepotServicePads(
        this.missionState,
        featuredChoices[0] ?? null,
      );
      const bossRoutes = this.runDirector.generateNextRouteChoices(
        this.runState,
        this.missionState.vehicle,
      );
      this.roomInteractionSystem.openNorthernRouteGates(this.missionState, bossRoutes);
      this.setMissionBanner('719 战前整备站：开车驶入服务台补甲/强化，随后北上决战 BOSS！', 3.4);
      collectedEvents.push({ kind: 'room_cleared', role });
      return;
    }

    if (role === 'boss') {
      return;
    }

    // 常规/前哨/救援/精英房清剿：结算合金与自适应核心燃料，并空投地面 3 选 1 底座（无弹窗！）
    const routeMeta = this.runState.currentRouteMeta;
    const bonuses = this.baseGarageSystem.computeBaseBonuses();
    const alloyScale = this.missionState.levelDefinition.alloyRewardScale ?? 1.0;
    this.runState.roomsClearedCount += 1;
    this.runState.runAlloyEarned += Math.round(
      (ROGUELITE_RULES.alloyPerRoomClear + (routeMeta.alloyBonus ?? 0)) * alloyScale,
    );
    this.runState.runFuelEarned += Math.max(
      1,
      Math.round(ROGUELITE_RULES.fuelPerRoomClear * bonuses.coreFuelDropMultiplier),
    );
    this.missionState.vehicle.turboBoostRemainingSeconds =
      this.missionState.vehicle.tacticalModifiers?.turboDurationSeconds ?? 2.0;

    // 若已装配“过房空投补甲”强化，清房自动补回外挂装甲板
    const roomClearArmorRepair =
      this.missionState.vehicle.tacticalModifiers?.roomClearArmorRepair ?? 0;
    if (roomClearArmorRepair > 0 && this.missionState.vehicle.maximumArmorPlates > 0) {
      this.missionState.vehicle.armorPlates = Math.min(
        this.missionState.vehicle.maximumArmorPlates,
        this.missionState.vehicle.armorPlates + roomClearArmorRepair,
      );
    }

    // 精英房肃清奖励：缴获残破精英战车《719-劫掠重型炮艇车》残骸并额外掉落 1 枚粘结细胞
    if (role === 'elite') {
      this.runState.runBioCellsEarned = (this.runState.runBioCellsEarned ?? 0) + 1;
      const wreckId = 'agency_wreck_juggernaut';
      if (
        !this.baseGarageSystem.isVehicleOwned(wreckId) &&
        !(this.baseGarageSystem.profile.discoveredWreckVehicleIds ?? []).includes(wreckId) &&
        !(this.runState.capturedWreckIds ?? []).includes(wreckId)
      ) {
        this.runState.capturedWreckIds.push(wreckId);
        this.setMissionBanner('缴获残破精英战车【719-劫掠重型炮艇车】！回基地消耗合金即可修复！', 3.4);
      }
    }

    // 顺手营救了本房幸存者或走高危精英路线可把地面 3 选 1 奖励提档！
    const rarityTier = Math.min(
      2,
      (routeMeta.rarityShift ?? 0) + (this.missionState.roomRescuedCount > 0 ? 1 : 0),
    );
    const upgradeChoices = this.tacticalUpgradeSystem.rollUpgradeChoices(this.missionState, {
      preferredFaction: routeMeta.rewardFaction ?? null,
      rarityTier,
    });
    if (upgradeChoices.length > 0) {
      this.roomInteractionSystem.spawnGroundUpgradePedestals(
        this.missionState,
        upgradeChoices,
        rarityTier,
      );
      this.setMissionBanner('防线肃清！719 地面三选一强化已空投，开车驶入底座拾取！', 3.0);
    } else {
      const nextRoutes = this.runDirector.generateNextRouteChoices(
        this.runState,
        this.missionState.vehicle,
      );
      this.roomInteractionSystem.openNorthernRouteGates(this.missionState, nextRoutes);
      this.setMissionBanner('防线肃清！北侧战区闸门已开启！', 2.4);
    }
    collectedEvents.push({ kind: 'room_cleared', role, rarityTier });
  }

  /**
   * 处理第 7 房战前整备站的 3 处地面实体服务台交互。
   * @param {Record<string, any>} pad - 被触发的服务台对象。
   * @returns {void}
   */
  handleDepotServicePad(pad) {
    const vehicle = this.missionState.vehicle;
    const availableAlloy = (this.runState?.runAlloyEarned ?? 0) + this.baseGarageSystem.profile.alloy;

    if (pad.kind === 'depot_free_kit') {
      vehicle.hitPoints = Math.min(
        vehicle.maximumHitPoints,
        vehicle.hitPoints + Math.round(vehicle.maximumHitPoints * 0.35),
      );
      vehicle.missileCharges = (vehicle.missileCharges ?? 0) + 1;
      this.setMissionBanner('已领取 719 战地应急包：耐久 +35%，追踪导弹 +1 发！', 2.6);
      return;
    }

    const cost = pad.alloyCost ?? 0;
    if (availableAlloy < cost) {
      pad.consumed = false;
      pad.confirmElapsedSeconds = 0;
      this.setMissionBanner(`合金不足（需要 ${cost} 合金，当前可用 ${availableAlloy}）`, 2.0);
      return;
    }

    // 优先扣除本局已收集的合金，不足部分由基地合金补足
    let remainingCost = cost;
    if (this.runState && this.runState.runAlloyEarned > 0) {
      const deductRun = Math.min(this.runState.runAlloyEarned, remainingCost);
      this.runState.runAlloyEarned -= deductRun;
      remainingCost -= deductRun;
    }
    if (remainingCost > 0) {
      this.baseGarageSystem.profile.alloy = Math.max(
        0,
        this.baseGarageSystem.profile.alloy - remainingCost,
      );
      this.baseGarageSystem.saveProfile();
    }

    if (pad.kind === 'depot_repair') {
      vehicle.armorPlates = vehicle.maximumArmorPlates;
      vehicle.hitPoints = vehicle.maximumHitPoints;
      this.setMissionBanner('外挂装甲板与车体耐久已全部修满！', 2.6);
    } else if (pad.kind === 'depot_buy_upgrade' && pad.card) {
      this.tacticalUpgradeSystem.applyUpgradeChoice(this.missionState, pad.card.id);
      this.setMissionBanner(`整备强化已安装：【${pad.card.nameZh}】`, 2.6);
    }
  }

  /**
   * 提取跨房/跨章继承的载具状态快照（供房间切换与断点存盘共用）。
   * @param {Record<string, any>} previousVehicle - 上一房载具状态。
   * @returns {Record<string, any>}
   */
  captureVehicleCarryOver(previousVehicle) {
    return {
      score: this.missionState.score,
      hitPoints: previousVehicle.hitPoints,
      maximumHitPoints: previousVehicle.maximumHitPoints,
      armorPlates: previousVehicle.armorPlates,
      maximumArmorPlates: previousVehicle.maximumArmorPlates,
      emergencyRevivesRemaining: previousVehicle.emergencyRevivesRemaining,
      primaryHeavySlot: previousVehicle.primaryHeavySlot,
      missileCharges: previousVehicle.missileCharges,
      explosiveWeaponLevel: previousVehicle.explosiveWeaponLevel,
      upgradeStacks: { ...previousVehicle.upgradeStacks },
      tacticalModifiers: { ...previousVehicle.tacticalModifiers },
    };
  }

  /**
   * 将当前 Roguelite 房间进度写入断点存档（每次切入新房自动执行）。
   * @returns {void}
   */
  saveCurrentRunCheckpoint() {
    if (this.gameMode !== 'roguelite' || !this.runState) {
      return;
    }
    this.runCheckpointStorage.saveCheckpoint({
      vehicleId: this.selectedVehicleId,
      runState: this.runState,
      carryOverVehicle: this.captureVehicleCarryOver(this.missionState.vehicle),
    });
  }

  /**
   * 驶入北侧战区闸门后无缝切入下一房间，保留战车耐久、装甲板、导弹发数与全部强化构筑。
   * @param {Record<string, any>} chosenRoute - 玩家选择的闸门路线配置。
   * @returns {void}
   */
  transitionToNextRogueliteRoom(chosenRoute) {
    if (!this.runState) {
      return;
    }
    const carryOver = this.captureVehicleCarryOver(this.missionState.vehicle);

    this.runDirector.advanceToChosenRoute(this.runState, chosenRoute);
    const nextRoomDefinition = this.runDirector.buildCurrentRoomLevelDefinition(this.runState);
    const garageSnapshot = this.baseGarageSystem.getSnapshot();

    this.missionState = this.stateFactory.createMissionState(0, this.selectedVehicleId, {
      customLevelDefinition: nextRoomDefinition,
      garageSnapshot,
      carryOverVehicle: carryOver,
      gameMode: 'roguelite',
    });
    this.missionState.phase = 'playing';
    this.syncVehicleLoadState();
    this.saveCurrentRunCheckpoint();

    this.logger.info('roguelite_room_entered', {
      roomNumber: this.runState.currentRoomNumber,
      templateId: chosenRoute.templateId,
    });
    this.dispatchEvent({
      kind: 'room_transitioned',
      roomNumber: this.runState.currentRoomNumber,
      levelId: nextRoomDefinition.id,
    });
  }

  /**
   * 结束当前战局并记录结构化日志（Roguelite 模式同步结算合金与自适应核心燃料回基地，并清理断点）。
   * @param {'victory' | 'defeat'} outcome - 胜负结果。
   * @returns {void}
   */
  finishMission(outcome) {
    if (this.missionState.phase === 'victory' || this.missionState.phase === 'defeat') {
      return;
    }
    this.missionState.phase = outcome;
    if (this.gameMode === 'roguelite' && this.runState) {
      this.runCheckpointStorage.clearCheckpoint();
      if (outcome === 'victory') {
        const alloyScale = this.missionState.levelDefinition.alloyRewardScale ?? 1.0;
        this.runState.runAlloyEarned += Math.round(95 * alloyScale);
        this.runState.runFuelEarned += 8 + this.runState.chapterIndex * 3;
        this.runState.runBioCellsEarned = (this.runState.runBioCellsEarned ?? 0) + 3;
      }
      const rescueBioBonus = Math.floor((this.runState.runRescuedSurvivors ?? 0) / 3);
      this.lastRunSettlement = this.baseGarageSystem.commitRunRewards({
        alloyEarned: this.runState.runAlloyEarned,
        fuelEarned: this.runState.runFuelEarned,
        bioCellsEarned: (this.runState.runBioCellsEarned ?? 0) + rescueBioBonus,
        capturedWreckIds: this.runState.capturedWreckIds ?? [],
        rescuedCount: this.runState.runRescuedSurvivors,
        chapterCleared: outcome === 'victory',
      });
    }
    this.logger.info('mission_finished', {
      outcome,
      gameMode: this.gameMode,
      levelId: this.missionState.levelDefinition.id,
      score: this.missionState.score,
      rescuedSurvivorsCount: this.missionState.rescuedSurvivorsCount,
      enemiesDestroyedCount: this.missionState.enemiesDestroyedCount,
    });
    this.dispatchEvent({
      kind: 'mission_finished',
      outcome,
      settlement: this.lastRunSettlement,
    });
  }

  /**
   * 设置 HUD 顶部战况播报横幅。
   * @param {string} messageText - 中文播报内容。
   * @param {number} durationSeconds - 显示时长（秒）。
   * @returns {void}
   */
  setMissionBanner(messageText, durationSeconds) {
    this.missionState.pendingBannerText = messageText;
    this.missionState.pendingBannerRemainingSeconds = durationSeconds;
  }

  /**
   * 返回当前关底 BOSS 的状态快照（供 HUD 绘制 BOSS 血条）。
   * @returns {{ nameZh: string, hitPoints: number, maximumHitPoints: number, activated: boolean, destroyed: boolean } | null}
   */
  getBossSummary() {
    const bossEntity = this.missionState.enemies.find(
      enemy => enemy.behavior === 'fortress_boss',
    );
    if (!bossEntity) {
      return null;
    }
    return {
      nameZh: bossEntity.nameZh,
      hitPoints: bossEntity.hitPoints,
      maximumHitPoints: bossEntity.maximumHitPoints,
      activated: bossEntity.activated,
      destroyed: bossEntity.destroyed,
    };
  }

  /**
   * 生成精简状态摘要（供测试契约与 window.__omGame 探针读取）。
   * @returns {Record<string, unknown>} 当前战局摘要。
   */
  getSummarySnapshot() {
    const vehicle = this.missionState.vehicle;
    return {
      phase: this.missionState.phase,
      gameMode: this.gameMode,
      roomNumber: this.runState?.currentRoomNumber ?? null,
      totalRooms: this.runState?.totalRooms ?? null,
      levelId: this.missionState.levelDefinition.id,
      levelNameZh: this.missionState.levelDefinition.nameZh,
      vehicleId: vehicle.profile.id,
      primaryHeavySlot: vehicle.primaryHeavySlot,
      score: this.missionState.score,
      hitPoints: vehicle.hitPoints,
      maximumHitPoints: vehicle.maximumHitPoints,
      armorPlates: vehicle.armorPlates ?? 0,
      maximumArmorPlates: vehicle.maximumArmorPlates ?? 0,
      missileCharges: vehicle.missileCharges ?? 0,
      missileAutoFire: Boolean(vehicle.missileAutoFire),
      loadUsedTons: vehicle.loadUsedTons ?? 0,
      loadCapacityTons: vehicle.loadCapacityTons ?? 0,
      overloaded: Boolean(vehicle.overloaded),
      runAlloyEarned: this.runState?.runAlloyEarned ?? 0,
      runFuelEarned: this.runState?.runFuelEarned ?? 0,
      groundPedestalsCount: this.missionState.groundPedestals.filter(item => !item.consumed).length,
      activeRouteGatesCount: this.missionState.routeGates.filter(item => item.active).length,
      explosiveWeaponLevel: vehicle.explosiveWeaponLevel,
      explosiveOvercharged: vehicle.explosiveOvercharged,
      isBracingStationary: vehicle.isBracingStationary,
      carriedSurvivorsCount: vehicle.carriedSurvivors.length,
      passengerCapacity: vehicle.profile.passengerCapacity,
      rescuedSurvivorsCount: this.missionState.rescuedSurvivorsCount,
      totalSurvivorsInLevel: this.missionState.totalSurvivorsInLevel,
      enemiesRemainingCount: this.missionState.enemies.filter(enemy => !enemy.destroyed).length,
      positionX: Number(vehicle.positionX.toFixed(2)),
      positionZ: Number(vehicle.positionZ.toFixed(2)),
      elapsedSeconds: Number(this.missionState.elapsedSeconds.toFixed(2)),
    };
  }

  /**
   * 向全部表现层订阅者分发领域事件，并隔离单个监听器异常以防崩溃主循环。
   * @param {Record<string, any>} domainEvent - 领域事件对象。
   * @returns {void}
   */
  dispatchEvent(domainEvent) {
    for (const listener of this.eventListeners) {
      try {
        listener(domainEvent);
      } catch (error) {
        this.logger.error('event_listener_failed', {
          eventKind: domainEvent.kind,
          errorMessage: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }
}
