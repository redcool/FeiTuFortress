/**
 * 浏览器运行入口与顶层表现层装配。
 * 原因：将 WebGL 渲染、输入、音效与 HUD 统一挂接到唯一流程编排器 GameOrchestrator，
 *       并暴露标准化的 window.__omGame 探针便于自动化测试与 OpenGame Studio 集成。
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

  const orchestrator = new GameOrchestrator();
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
  // 异步尝试加载本地可选外部 3D 模型（如 Synty 转换的 GLB）；若存在则无缝刷新场景替换占位网格。
  sceneRenderer.loadOptionalExternalModels().then(loadedCount => {
    if (loadedCount > 0) {
      logger.info('external_models_loaded', { loadedCount });
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    }
  });

  const headsUpDisplay = new HeadsUpDisplay({
    onSelectVehicle: vehicleId => {
      audioSynthesizer.unlockAudio();
      orchestrator.selectVehicle(vehicleId);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onSelectLevel: levelIndex => {
      audioSynthesizer.unlockAudio();
      orchestrator.selectLevel(levelIndex);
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
      const targetPhase = orchestrator.missionState.phase === 'defeat' ? 'ready' : 'playing';
      orchestrator.resetMission(targetPhase);
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
    },
    onAdvanceNextLevel: () => {
      audioSynthesizer.unlockAudio();
      orchestrator.advanceToNextLevel();
      sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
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
    onQuickRestart: () => {
      if (orchestrator.missionState.phase !== 'ready') {
        orchestrator.resetMission('playing');
        sceneRenderer.rebuildSceneForMission(orchestrator.missionState);
      }
    },
  });

  orchestrator.subscribeEvent(domainEvent => {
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

  // 通过 FTCommonTools/responsive-viewport 统一管理横竖屏尺寸、安全区内缩与视场角补偿。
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

  // 固定时间步长累加器：避免高刷或掉帧导致物理速度与弹道漂移。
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
    );

    requestAnimationFrame(runAnimationFrame);
  }

  // 兼容 OpenGame Studio 的自动化检测探针接口。
  globalThis.__omGame = Object.freeze({
    getState: () => orchestrator.getSummarySnapshot(),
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

  headsUpDisplay.renderHud(orchestrator.missionState, orchestrator.getBossSummary());
  requestAnimationFrame(runAnimationFrame);
}

bootstrapApplication();
