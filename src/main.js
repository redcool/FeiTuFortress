/**
 * 浏览器运行入口与顶层表现层装配。
 * 原因：默认以 v0.1.0.0 Roguelite 8 房 + 719 地下基地模式启动，所有 UI/渲染/音效均统一挂接到 GameOrchestrator。
 */
import { createViewportListener } from '../vendor/FTCommonTools/responsive-viewport/ViewportListener.js';
import { PRESENTATION_MODE } from '../vendor/FTCommonTools/responsive-viewport/ViewportLayout.js';
import { AudioSynthesizer } from './audio/AudioSynthesizer.js';
import { GameOrchestrator } from './core/GameOrchestrator.js';
import { ProgressStorage } from './core/ProgressStorage.js';
import { CAMERA_SETTINGS, SIMULATION_RULES } from './generated/GameTuning.js';
import { InputController } from './input/InputController.js';
import { StructuredLogger } from './logging/StructuredLogger.js';
import { SceneRenderer } from './render/SceneRenderer.js';
import { HeadsUpDisplay } from './ui/HeadsUpDisplay.js';

/**
 * 启动《废土要塞》浏览器应用。
 * @returns {void}
 */
function bootstrapApplication() {
  const logger = new StructuredLogger('BrowserBootstrap');
  const canvasElement = /** @type {HTMLCanvasElement | null} */ (
    document.getElementById('game-canvas')
  );
  if (!canvasElement) {
    logger.error('canvas_missing', { elementId: 'game-canvas' });
    return;
  }

  const orchestrator = new GameOrchestrator({ gameMode: 'roguelite' });
  const progressStorage = new ProgressStorage();
  const audioSynthesizer = new AudioSynthesizer();

  /** @type {SceneRenderer} */
  let sceneRenderer;
  try {
    sceneRenderer = new SceneRenderer(canvasElement);
  } catch (error) {
    logger.error('webgl_init_failed', {
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    const description = document.getElementById('overlay-description');
    if (description) {
      description.textContent = '当前环境未启用 WebGL 硬件加速，请开启后刷新页面。';
    }
    return;
  }

  sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
  sceneRenderer.loadOptionalExternalModels().then(loadedCount => {
    if (loadedCount > 0) {
      logger.info('external_models_loaded', { loadedCount });
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    }
  });

  const headsUpDisplay = new HeadsUpDisplay({
    onSwitchGameMode: mode => {
      audioSynthesizer.unlockAudio();
      orchestrator.switchGameMode(mode);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onSelectVehicle: vehicleId => {
      audioSynthesizer.unlockAudio();
      orchestrator.selectVehicle(vehicleId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onPurchaseVehicle: vehicleId => {
      audioSynthesizer.unlockAudio();
      orchestrator.purchaseVehicle(vehicleId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onRentVehicle: vehicleId => {
      audioSynthesizer.unlockAudio();
      orchestrator.rentAndSelectVehicle(vehicleId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onRepairWreckVehicle: vehicleId => {
      audioSynthesizer.unlockAudio();
      orchestrator.repairWreckedVehicle(vehicleId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onBreedBioVehicle: vehicleId => {
      audioSynthesizer.unlockAudio();
      orchestrator.breedBioVehicle(vehicleId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onChangeAudioVolume: nextVolumes => {
      audioSynthesizer.unlockAudio();
      audioSynthesizer.setVolumeSettings(nextVolumes);
    },
    onResumeCheckpoint: () => {
      audioSynthesizer.unlockAudio();
      orchestrator.resumeRunFromCheckpoint();
    },
    onSelectLevel: levelIndex => {
      audioSynthesizer.unlockAudio();
      orchestrator.selectLevel(levelIndex);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onSelectPrimaryHeavySlot: slotMode => {
      audioSynthesizer.unlockAudio();
      orchestrator.setPrimaryHeavySlot(slotMode);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onToggleMissileAuto: () => {
      audioSynthesizer.unlockAudio();
      const next = !orchestrator.missionState.vehicle.missileAutoFire;
      orchestrator.setMissileAutoFire(next);
    },
    onFireMissileSalvo: () => {
      audioSynthesizer.unlockAudio();
      orchestrator.triggerMissileSalvo();
    },
    onSelectOrUnlockCore: coreId => {
      audioSynthesizer.unlockAudio();
      orchestrator.unlockOrEquipEnergyCore(coreId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onUpgradeEquippedCore: () => {
      audioSynthesizer.unlockAudio();
      orchestrator.upgradeEquippedEnergyCore();
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onUpgradeBaseItem: upgradeId => {
      audioSynthesizer.unlockAudio();
      orchestrator.upgradeBaseItem(upgradeId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onStartMission: () => {
      audioSynthesizer.unlockAudio();
      const shouldRebuild =
        orchestrator.missionState.phase === 'victory' ||
        orchestrator.missionState.phase === 'defeat';
      orchestrator.startMission();
      if (shouldRebuild) {
        sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
      }
    },
    onTogglePause: () => {
      orchestrator.togglePause();
    },
    onRestartMission: () => {
      audioSynthesizer.unlockAudio();
      const targetPhase =
        orchestrator.missionState.phase === 'victory' && !orchestrator.getGarageSnapshot().hasNextChapter
          ? 'playing'
          : 'ready';
      orchestrator.resetMission(targetPhase);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onAdvanceNextLevel: () => {
      audioSynthesizer.unlockAudio();
      if (orchestrator.gameMode === 'roguelite') {
        const continued = orchestrator.continueToNextRogueliteChapter();
        if (!continued) {
          orchestrator.resetMission('ready');
          sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
        }
      } else {
        orchestrator.advanceToNextLevel();
        sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
      }
    },
    onToggleMute: () => {
      audioSynthesizer.unlockAudio();
      return audioSynthesizer.toggleMute();
    },
    onChooseUpgrade: upgradeId => {
      audioSynthesizer.unlockAudio();
      orchestrator.chooseTacticalUpgrade(upgradeId);
    },
  });

  const inputController = new InputController(canvasElement, {
    onFirstInteraction: () => audioSynthesizer.unlockAudio(),
    onTogglePause: () => orchestrator.togglePause(),
    onFireMissileSalvo: () => orchestrator.triggerMissileSalvo(),
    onQuickRestart: () => {
      if (orchestrator.missionState.phase !== 'ready') {
        orchestrator.resetMission('playing');
        sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
      }
    },
  });

  orchestrator.subscribeEvent(domainEvent => {
    if (domainEvent.kind === 'room_transitioned') {
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
      return;
    }
    if (domainEvent.kind === 'mission_finished') {
      progressStorage.recordMissionResult({
        score: orchestrator.missionState.score,
        levelId: orchestrator.missionState.levelDefinition.id,
        victory: domainEvent.outcome === 'victory',
      });
    }
    sceneRenderer.handleDomainEvent(domainEvent, orchestrator.missionState);
    audioSynthesizer.handleDomainEvent(domainEvent);
  });

  createViewportListener({
    element: document.body,
    safeAreaProbe: document.getElementById('safe-area-probe'),
    designWidth: CAMERA_SETTINGS.designWidth,
    designHeight: CAMERA_SETTINGS.designHeight,
    mode: PRESENTATION_MODE.expand,
    maximumPixelRatio: CAMERA_SETTINGS.maximumPixelRatio,
    designVerticalFieldOfView: CAMERA_SETTINGS.fieldOfView,
    onLayoutChange: viewportLayout => {
      sceneRenderer.applyViewportLayout(viewportLayout);
      headsUpDisplay.applySafeInsets(viewportLayout.safeInsets);
    },
  });

  let previousTimestampMilliseconds = performance.now();
  let accumulatedSeconds = 0;
  let measuredFramesPerSecond = 60;
  let frameCounter = 0;
  let fpsWindowStartMilliseconds = previousTimestampMilliseconds;

  /**
   * 主渲染与固定步长调度循环。
   * @param {number} timestampMilliseconds - 浏览器高精度时间戳。
   * @returns {void}
   */
  function runAnimationFrame(timestampMilliseconds) {
    const rawDeltaSeconds = (timestampMilliseconds - previousTimestampMilliseconds) / 1000;
    previousTimestampMilliseconds = timestampMilliseconds;
    const frameDeltaSeconds = Math.min(
      SIMULATION_RULES.maximumFrameDeltaSeconds,
      Math.max(0, rawDeltaSeconds),
    );

    frameCounter += 1;
    if (timestampMilliseconds - fpsWindowStartMilliseconds >= 1000) {
      measuredFramesPerSecond = frameCounter;
      frameCounter = 0;
      fpsWindowStartMilliseconds = timestampMilliseconds;
    }

    if (orchestrator.missionState.phase === 'playing') {
      accumulatedSeconds += frameDeltaSeconds;
      const fixedStep = SIMULATION_RULES.fixedStepSeconds;
      while (accumulatedSeconds >= fixedStep) {
        accumulatedSeconds -= fixedStep;
        const inputSnapshot = inputController.sampleInputSnapshot();
        orchestrator.stepSimulation(inputSnapshot, fixedStep);
      }
    } else {
      accumulatedSeconds = 0;
    }

    sceneRenderer.renderFrame(orchestrator.missionState, frameDeltaSeconds);
    headsUpDisplay.renderHud(
      orchestrator.missionState,
      orchestrator.getBossSummary(),
      inputController.getJoystickVisualState(),
      progressStorage.getSnapshot(),
      orchestrator.getGarageSnapshot(),
      orchestrator.runState,
    );

    requestAnimationFrame(runAnimationFrame);
  }

  globalThis.__omGame = Object.freeze({
    getState: () => orchestrator.getSummarySnapshot(),
    getGarage: () => orchestrator.getGarageSnapshot(),
    getStats: () => ({
      fps: measuredFramesPerSecond,
      drawCalls: sceneRenderer.getDrawCallCount(),
      entities:
        orchestrator.missionState.enemies.length +
        orchestrator.missionState.projectiles.length +
        orchestrator.missionState.survivors.length,
      phase: orchestrator.missionState.phase,
    }),
    start: () => {
      orchestrator.startMission();
    },
    restart: () => {
      orchestrator.resetMission('playing');
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
  });

  if (new URLSearchParams(globalThis.location.search).has('autostart')) {
    orchestrator.startMission();
  }

  headsUpDisplay.syncAudioSettingsUi(audioSynthesizer.getVolumeSettings());
  headsUpDisplay.renderHud(
    orchestrator.missionState,
    orchestrator.getBossSummary(),
    null,
    progressStorage.getSnapshot(),
    orchestrator.getGarageSnapshot(),
    orchestrator.runState,
  );
  requestAnimationFrame(runAnimationFrame);
}

bootstrapApplication();
