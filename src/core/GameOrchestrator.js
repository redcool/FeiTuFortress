/**
 * 游戏核心流程编排器（Orchestrator）。
 * 原因：严格遵循集中流程调度原则，所有子模块仅由本编排器协调调用，禁止子模块间互相直接调用。
 */
import { SCORING_RULES, SIMULATION_RULES, WEAPON_RULES } from '../generated/GameTuning.js';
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
import { GameStateFactory } from './GameStateFactory.js';

export class GameOrchestrator {
  /**
   * 构造流程编排器并装配全部无头核心子系统。
   * @param {{ silentLogs?: boolean, initialLevelIndex?: number, initialVehicleId?: string }} [options] - 初始化选项。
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

    this.selectedLevelIndex = options.initialLevelIndex ?? 0;
    this.selectedVehicleId = options.initialVehicleId ?? DEFAULT_VEHICLE_ID;
    this.missionState = this.stateFactory.createMissionState(
      this.selectedLevelIndex,
      this.selectedVehicleId,
    );

    /** @type {Array<(event: Record<string, any>) => void>} */
    this.eventListeners = [];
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
    this.missionState = this.stateFactory.createMissionState(
      this.selectedLevelIndex,
      this.selectedVehicleId,
    );
    this.missionState.phase = targetPhase;
    this.logger.info('mission_reset', {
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

    // 1. 推进玩家载具驾驶移动（PC 与手机统一只需操控载具方向）
    this.vehicleController.updateVehicle(
      this.missionState,
      inputSnapshot,
      clampedDeltaSeconds,
      resolveMovement,
    );

    // 2. 自动索敌并按冷却节拍自动发射机枪与破甲重炮
    const { machineGunTarget, explosiveTarget } = this.autoTargetingSystem.resolveTargets(
      this.missionState,
    );
    const turretFocusTarget =
      explosiveTarget && this.missionState.vehicle.explosiveCooldownRemainingSeconds <= 0.25
        ? explosiveTarget
        : (machineGunTarget ?? explosiveTarget);
    this.vehicleController.alignTurretToTarget(this.missionState, turretFocusTarget);

    if (machineGunTarget) {
      const gunEvent = this.combatSystem.tryFireMachineGun(this.missionState, machineGunTarget);
      if (gunEvent) {
        collectedEvents.push(gunEvent);
      }
    }
    if (explosiveTarget) {
      const explosiveEvent = this.combatSystem.tryFireExplosive(
        this.missionState,
        explosiveTarget,
      );
      if (explosiveEvent) {
        collectedEvents.push(explosiveEvent);
      }
    }

    // 3. 推进所有弹道与爆炸结算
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

    // 6. 由编排器统一解释并串联跨模块领域事件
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
        if (domainEvent.shouldUpgradeWeapon) {
          const upgrade = this.vehicleController.upgradeExplosiveWeapon(this.missionState);
          if (upgrade.upgraded) {
            this.setMissionBanner(`撤离交付达标！副武器升级为【${upgrade.weaponNameZh}】`, 2.6);
          }
        }
        if (domainEvent.shouldTriggerTacticalChoice && this.missionState.phase === 'playing') {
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
      } else if (domainEvent.kind === 'boss_activated') {
        this.setMissionBanner(`警告：${domainEvent.bossNameZh} 已激活！摧毁要塞核心！`, 3.0);
        this.logger.info('boss_activated', { bossNameZh: domainEvent.bossNameZh });
      } else if (domainEvent.kind === 'player_hit_requested') {
        const result = this.vehicleController.applyDamageToVehicle(
          this.missionState,
          domainEvent.damage,
        );
        if (result.applied) {
          this.dispatchEvent({
            kind: 'player_damaged',
            damage: domainEvent.damage,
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
        if (domainEvent.behavior === 'fortress_boss') {
          this.missionState.score += SCORING_RULES.scorePerLevelCleared;
          this.finishMission('victory');
        }
      }

      this.dispatchEvent(domainEvent);
    }
  }

  /**
   * 结束当前战局并记录结构化日志。
   * @param {'victory' | 'defeat'} outcome - 胜负结果。
   * @returns {void}
   */
  finishMission(outcome) {
    if (this.missionState.phase === 'victory' || this.missionState.phase === 'defeat') {
      return;
    }
    this.missionState.phase = outcome;
    this.logger.info('mission_finished', {
      outcome,
      levelId: this.missionState.levelDefinition.id,
      score: this.missionState.score,
      rescuedSurvivorsCount: this.missionState.rescuedSurvivorsCount,
      enemiesDestroyedCount: this.missionState.enemiesDestroyedCount,
    });
    this.dispatchEvent({ kind: 'mission_finished', outcome });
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
      levelId: this.missionState.levelDefinition.id,
      levelNameZh: this.missionState.levelDefinition.nameZh,
      vehicleId: vehicle.profile.id,
      score: this.missionState.score,
      hitPoints: vehicle.hitPoints,
      maximumHitPoints: vehicle.maximumHitPoints,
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
