/**
 * Three.js 3D 场景渲染器。
 * 原因：专门负责 WebGL 渲染管线、斜俯视跟踪镜头、屏幕震动反馈与战局状态到 3D 网格的同步。
 */
import * as THREE from '../../vendor/three.module.min.js';
import { FeedbackController } from '../../vendor/GameFeel.js';
import {
  createFillLight,
  createSkyGradient,
  createSunLight,
} from '../../vendor/VisualKit.js';
import { CAMERA_SETTINGS, WEAPON_RULES } from '../generated/GameTuning.js';
import { BattlefieldEffects } from './BattlefieldEffects.js';
import { ExternalModelLibrary } from './ExternalModelLibrary.js';
import { MeshFactory } from './MeshFactory.js';
import { RoomVisualFactory } from './RoomVisualFactory.js';

export class SceneRenderer {
  /**
   * 初始化 Three.js 场景、灯光、镜头与反馈控制器。
   * @param {HTMLCanvasElement} canvasElement - 目标画布元素。
   */
  constructor(canvasElement) {
    this.canvasElement = canvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: canvasElement,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    // 锚定《僵尸围城》暗钢蓝风暴氛围，让枪口焰、爆炸火光与霓虹警戒灯对比极强。
    this.scene.fog = new THREE.Fog('#2d3947', 46, 126);

    this.camera = new THREE.PerspectiveCamera(CAMERA_SETTINGS.fieldOfView, 16 / 9, 0.5, 220);
    this.feedbackController = new FeedbackController({ intensity: 1.0 });
    this.externalModelLibrary = new ExternalModelLibrary();
    this.meshFactory = new MeshFactory(this.externalModelLibrary);
    this.battlefieldEffects = new BattlefieldEffects();

    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);
    this.scene.add(this.battlefieldEffects.getContainer());
    this.roomVisualFactory = new RoomVisualFactory();

    this.isPortraitViewport = false;
    this.cameraFocusPoint = new THREE.Vector3(0, 0, -10);

    // 玩家 719 载具随车暖黄照明灯：照亮暗蓝废墟路面与附近掩体。
    this.vehicleWarmLight = new THREE.PointLight('#ffcf75', 6.5, 22, 1.5);
    this.vehicleWarmLight.position.set(0, 4.2, -8);
    this.scene.add(this.vehicleWarmLight);

    // 玩家载具车底停驻蓄力光环：停稳充能时显现并转为耀眼金色。
    this.bracingChargeRing = this.createTargetReticleMesh('#ffd166', 2.05, 2.38);
    this.scene.add(this.bracingChargeRing);

    this.machineGunReticle = this.createTargetReticleMesh('#f2be49', 1.35, 1.65);
    this.explosiveReticle = this.createTargetReticleMesh('#ff4d4d', 1.9, 2.3);
    this.scene.add(this.machineGunReticle);
    this.scene.add(this.explosiveReticle);

    /** @type {THREE.Group[]} */
    this.fortressSearchlights = [];
    /** @type {Map<string, { barGroup: THREE.Group, fillMesh: THREE.Mesh }>} */
    this.entityHealthBars = new Map();

    /** @type {Record<string, any> | null} */
    this.playerVehicleBundle = null;
    /** @type {Map<string, THREE.Group>} */
    this.barrelMeshes = new Map();
    /** @type {Map<string, { rootGroup: THREE.Group, intactGroup: THREE.Group, beaconMesh: THREE.Mesh }>} */
    this.prisonCampBundles = new Map();
    /** @type {Map<string, { rootGroup: THREE.Group, ringMesh: THREE.Mesh, chopperGroup: THREE.Group, rotorGroup: THREE.Group }>} */
    this.extractionPadBundles = new Map();
    /** @type {Map<string, THREE.Group>} */
    this.enemyMeshes = new Map();
    /** @type {Map<number, THREE.Group>} */
    this.survivorMeshes = new Map();
    /** @type {Map<number, THREE.Mesh>} */
    this.projectileMeshes = new Map();
    /** @type {Map<number, THREE.Mesh>} */
    this.explosionMeshes = new Map();
    /** @type {Map<string, Record<string, any>>} */
    this.groundPedestalVisuals = new Map();
    /** @type {Map<string, Record<string, any>>} */
    this.routeGateVisuals = new Map();
    /** @type {{ rootGroup: THREE.Group, leftSaw: THREE.Mesh, rightSaw: THREE.Mesh } | null} */
    this.meleeRamAttachment = null;

    this.setupLightingAndSky();
    this.resizeViewport();
  }

  /**
   * 装配《僵尸围城》同款暗钢蓝风暴天光、冷色环境补光与锐利定向月光/穿透日光。
   * @returns {void}
   */
  setupLightingAndSky() {
    const skyDome = createSkyGradient({
      zenith: '#1c2836',
      horizon: '#3c4d60',
      ground: '#242930',
      radius: 170,
    });
    this.scene.add(skyDome);

    const fillLight = createFillLight({
      skyColor: '#9ab6d4',
      groundColor: '#3a3532',
      intensity: 1.45,
    });
    this.scene.add(fillLight);

    this.sunLight = createSunLight({
      color: '#dce9ff',
      intensity: 2.15,
      position: { x: 26, y: 46, z: 22 },
      radius: 46,
      mapSize: 2048,
    });
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  /**
   * 创建地面自动索敌锁定光环，让玩家清楚看到机枪与重炮即将命中的目标。
   * @param {string} colorHex - 光环颜色。
   * @param {number} innerRadius - 内径。
   * @param {number} outerRadius - 外径。
   * @returns {THREE.Mesh} 锁定光环网格。
   */
  createTargetReticleMesh(colorHex, innerRadius, outerRadius) {
    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(innerRadius, outerRadius, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    reticle.rotation.x = -Math.PI * 0.5;
    reticle.position.y = 0.12;
    reticle.visible = false;
    return reticle;
  }

  /**
   * 消费 FTCommonTools/responsive-viewport 计算出的视口布局，同步像素比、尺寸与横竖屏视场角。
   * @param {Record<string, any>} viewportLayout - ViewportLayout 返回的布局对象。
   * @returns {void}
   */
  applyViewportLayout(viewportLayout) {
    this.renderer.setPixelRatio(viewportLayout.pixelRatio);
    this.renderer.setSize(viewportLayout.canvasWidth, viewportLayout.canvasHeight, false);
    this.camera.aspect = viewportLayout.aspectRatio;
    this.isPortraitViewport = Boolean(viewportLayout.isPortrait);
    const suggestedFov = viewportLayout.suggestedVerticalFieldOfView ?? CAMERA_SETTINGS.fieldOfView;
    this.camera.fov = Math.min(CAMERA_SETTINGS.maximumVerticalFieldOfView, suggestedFov);
    this.camera.updateProjectionMatrix();
  }

  /**
   * 默认兜底窗口尺寸同步（未传入 FTCommonTools 布局前使用）。
   * @returns {void}
   */
  resizeViewport() {
    const viewportWidth = Math.max(320, globalThis.innerWidth || 1280);
    const viewportHeight = Math.max(240, globalThis.innerHeight || 720);
    this.applyViewportLayout({
      canvasWidth: viewportWidth,
      canvasHeight: viewportHeight,
      aspectRatio: viewportWidth / viewportHeight,
      pixelRatio: Math.min(globalThis.devicePixelRatio || 1, CAMERA_SETTINGS.maximumPixelRatio),
      isPortrait: viewportWidth < viewportHeight,
      suggestedVerticalFieldOfView:
        viewportWidth < viewportHeight
          ? CAMERA_SETTINGS.maximumVerticalFieldOfView
          : CAMERA_SETTINGS.fieldOfView,
    });
  }

  /**
   * 异步预加载本地可选外部 GLB 模型（如已购 Synty 低模），加载完成后回调刷新场景。
   * @returns {Promise<number>} 成功加载的模型数量。
   */
  async loadOptionalExternalModels() {
    return this.externalModelLibrary.preloadOptionalModels();
  }

  /**
   * 根据新战局状态重建整个战区 3D 场景对象。
   * @param {Record<string, any>} missionState - 新初始化的战局状态。
   * @returns {void}
   */
  rebuildSceneForMission(missionState) {
    this.clearWorldObjects();

    const terrainGroup = this.meshFactory.createBattlefieldTerrain(missionState.levelDefinition);
    this.worldRoot.add(terrainGroup);

    for (const obstacle of missionState.obstacles) {
      this.worldRoot.add(this.meshFactory.createObstacleMesh(obstacle));
    }

    for (const barrel of missionState.explosiveBarrels) {
      const barrelMesh = this.meshFactory.createBarrelMesh(barrel);
      this.barrelMeshes.set(barrel.id, barrelMesh);
      this.worldRoot.add(barrelMesh);
    }

    for (const prisonCamp of missionState.prisonCamps) {
      const bundle = this.meshFactory.createPrisonCampMesh(prisonCamp);
      this.prisonCampBundles.set(prisonCamp.id, bundle);
      this.worldRoot.add(bundle.rootGroup);
    }

    for (const extractionPad of missionState.extractionPads) {
      const bundle = this.meshFactory.createExtractionPadMesh(extractionPad);
      this.extractionPadBundles.set(extractionPad.id, bundle);
      this.worldRoot.add(bundle.rootGroup);
    }

    this.playerVehicleBundle = this.meshFactory.createPlayerVehicleMesh(
      missionState.vehicle.profile,
    );
    if (missionState.vehicle.primaryHeavySlot === 'melee') {
      this.meleeRamAttachment = this.roomVisualFactory.createMeleeRamAttachment(
        missionState.vehicle.profile.dimensions.length,
      );
      this.playerVehicleBundle.rootGroup.add(this.meleeRamAttachment.rootGroup);
    } else {
      this.meleeRamAttachment = null;
    }
    this.worldRoot.add(this.playerVehicleBundle.rootGroup);

    this.createFortressSearchlights(missionState.levelDefinition);

    this.cameraFocusPoint.set(
      missionState.vehicle.positionX,
      0,
      missionState.vehicle.positionZ - CAMERA_SETTINGS.lookAheadNorth,
    );
    this.syncCameraPosition(missionState, 1.0);
  }

  /**
   * 在北端天启要塞两侧架设两道动态扫射探照灯光锥，还原《僵尸围城》据点压迫氛围。
   * @param {Record<string, any>} levelDefinition - 关卡定义。
   * @returns {void}
   */
  createFortressSearchlights(levelDefinition) {
    this.fortressSearchlights = [];
    const beamGeometry = new THREE.ConeGeometry(5.2, 34, 16, 1, true);
    beamGeometry.translate(0, -17, 0);
    beamGeometry.rotateX(Math.PI * 0.5);
    const beamMaterial = new THREE.MeshBasicMaterial({
      color: '#8fd3ff',
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    for (const sideSign of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(
        sideSign * (levelDefinition.width * 0.32),
        6.5,
        -levelDefinition.length + 1.5,
      );
      const beamMesh = new THREE.Mesh(beamGeometry, beamMaterial);
      beamMesh.rotation.x = 0.22;
      pivot.add(beamMesh);
      this.worldRoot.add(pivot);
      this.fortressSearchlights.push(pivot);
    }
  }

  /**
   * 根据领域事件触发镜头震动与 VfxKit 3D 粒子/曳光反馈。
   * @param {Record<string, any>} domainEvent - 领域事件。
   * @param {Record<string, any>} [missionState] - 当前战局状态。
   * @returns {void}
   */
  handleDomainEvent(domainEvent, missionState = null) {
    if (domainEvent.kind === 'explosion') {
      this.feedbackController.trigger({ strength: 0.22, duration: 0.22, fovKick: 1.4 });
    } else if (domainEvent.kind === 'player_damaged') {
      this.feedbackController.trigger({ strength: 0.26, duration: 0.26, fovKick: 1.8 });
    } else if (domainEvent.kind === 'prison_destroyed') {
      this.feedbackController.trigger({ strength: 0.24, duration: 0.25, fovKick: 1.5 });
    }
    if (missionState) {
      this.battlefieldEffects.handleDomainEvent(domainEvent, missionState);
    }
  }

  /**
   * 将当前战局全部动态实体同步至 3D 场景并渲染一帧。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} frameDeltaSeconds - 渲染帧间隔（秒）。
   * @returns {void}
   */
  renderFrame(missionState, frameDeltaSeconds) {
    this.syncPlayerVehicle(missionState);
    this.syncTargetReticles(missionState);
    this.syncEnvironmentProps(missionState);
    this.syncEnemies(missionState);
    this.syncWorldHealthBars(missionState);
    this.syncSurvivors(missionState);
    this.syncProjectiles(missionState);
    this.syncExplosions(missionState);
    this.syncGroundPedestalsAndGates(missionState, frameDeltaSeconds);
    this.syncFortressSearchlights(missionState);
    this.syncCameraPosition(missionState, frameDeltaSeconds);
    this.battlefieldEffects.updateEffects(missionState, frameDeltaSeconds, this.camera);

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * 更新北端要塞探照灯缓慢往复扫射角度。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncFortressSearchlights(missionState) {
    this.fortressSearchlights.forEach((pivot, index) => {
      const phaseOffset = index === 0 ? 0 : Math.PI;
      pivot.rotation.y = Math.sin(missionState.elapsedSeconds * 0.75 + phaseOffset) * 0.52;
    });
  }

  /**
   * 在受损的非 BOSS 敌军与受损拘押所头顶显示精简 3D 血条，提升战场可读性。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncWorldHealthBars(missionState) {
    const activeBarIds = new Set();

    const updateSingleBar = (barId, positionX, positionY, positionZ, ratio, fillColorHex) => {
      activeBarIds.add(barId);
      let bundle = this.entityHealthBars.get(barId);
      if (!bundle) {
        bundle = this.createWorldHealthBarBundle(fillColorHex);
        this.entityHealthBars.set(barId, bundle);
        this.worldRoot.add(bundle.barGroup);
      }
      const clampedRatio = Math.max(0.02, Math.min(1, ratio));
      bundle.barGroup.position.set(positionX, positionY, positionZ);
      bundle.barGroup.quaternion.copy(this.camera.quaternion);
      bundle.fillMesh.scale.x = clampedRatio;
      bundle.fillMesh.position.x = -(1 - clampedRatio) * 1.1;
    };

    for (const enemy of missionState.enemies) {
      if (
        enemy.destroyed ||
        enemy.behavior === 'fortress_boss' ||
        enemy.hitPoints >= enemy.maximumHitPoints
      ) {
        continue;
      }
      updateSingleBar(
        `enemy_${enemy.id}`,
        enemy.positionX,
        enemy.behavior === 'turret' ? 3.4 : 2.6,
        enemy.positionZ,
        enemy.hitPoints / enemy.maximumHitPoints,
        '#ff5252',
      );
    }

    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed || prisonCamp.hitPoints >= prisonCamp.maximumHitPoints) {
        continue;
      }
      updateSingleBar(
        `prison_${prisonCamp.id}`,
        prisonCamp.positionX,
        4.3,
        prisonCamp.positionZ,
        prisonCamp.hitPoints / prisonCamp.maximumHitPoints,
        '#ffd166',
      );
    }

    for (const [barId, bundle] of this.entityHealthBars.entries()) {
      if (!activeBarIds.has(barId)) {
        this.worldRoot.remove(bundle.barGroup);
        this.entityHealthBars.delete(barId);
      }
    }
  }

  /**
   * 构造单个头顶 3D 血条组（背景黑底 + 彩色前景条）。
   * @param {string} fillColorHex - 血条前景颜色。
   * @returns {{ barGroup: THREE.Group, fillMesh: THREE.Mesh }}
   */
  createWorldHealthBarBundle(fillColorHex) {
    const barGroup = new THREE.Group();
    const backgroundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.28),
      new THREE.MeshBasicMaterial({ color: '#101419', side: THREE.DoubleSide }),
    );
    barGroup.add(backgroundMesh);

    const fillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.2),
      new THREE.MeshBasicMaterial({ color: fillColorHex, side: THREE.DoubleSide }),
    );
    fillMesh.position.z = 0.01;
    barGroup.add(fillMesh);

    return { barGroup, fillMesh };
  }

  /**
   * 同步地面机枪锁定环与重炮锁定环，直观反馈走位控距后的目标选择。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncTargetReticles(missionState) {
    const isPlaying = missionState.phase === 'playing';
    const vehicle = missionState.vehicle;

    const machineGunTarget = isPlaying ? vehicle.lockedMachineGunTarget : null;
    this.machineGunReticle.visible = Boolean(machineGunTarget);
    if (machineGunTarget) {
      this.machineGunReticle.position.set(
        machineGunTarget.positionX,
        0.12,
        machineGunTarget.positionZ,
      );
    }

    const explosiveTarget = isPlaying ? vehicle.lockedExplosiveTarget : null;
    this.explosiveReticle.visible = Boolean(explosiveTarget);
    if (explosiveTarget) {
      const cooldownDuration = vehicle.profile.explosiveCooldownSeconds;
      const chargeRatio = Math.max(
        0,
        Math.min(1, 1 - vehicle.explosiveCooldownRemainingSeconds / cooldownDuration),
      );
      const pulseScale = 0.85 + chargeRatio * 0.3 + Math.sin(missionState.elapsedSeconds * 10) * 0.05;
      this.explosiveReticle.position.set(
        explosiveTarget.positionX,
        0.15,
        explosiveTarget.positionZ,
      );
      this.explosiveReticle.scale.set(pulseScale, pulseScale, 1);
      this.explosiveReticle.material.opacity = 0.35 + chargeRatio * 0.6;
      this.explosiveReticle.material.color.set(vehicle.explosiveOvercharged ? '#ffd166' : '#ff4d4d');
    }
  }

  /**
   * 获取当前渲染器绘制调用次数（供性能探针使用）。
   * @returns {number}
   */
  getDrawCallCount() {
    return this.renderer.info.render.calls;
  }

  /**
   * 同步玩家载具位置、转向、炮塔朝向、受击闪烁与载客指示灯。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncPlayerVehicle(missionState) {
    if (!this.playerVehicleBundle) {
      return;
    }
    const vehicle = missionState.vehicle;
    const { rootGroup, bodyGroup, turretGroup, passengerDots } = this.playerVehicleBundle;
    rootGroup.position.set(vehicle.positionX, 0, vehicle.positionZ);
    bodyGroup.rotation.set(
      vehicle.tiltPitchRadians,
      vehicle.headingRadians,
      vehicle.tiltRollRadians,
    );

    const worldAimHeading = Math.atan2(-vehicle.aimDirectionX, -vehicle.aimDirectionZ);
    turretGroup.rotation.y = worldAimHeading - vehicle.headingRadians;

    // 受击无敌帧期间做闪烁反馈，提示玩家处于短暂保护状态。
    const blinkHidden =
      vehicle.invulnerableRemainingSeconds > 0 &&
      Math.floor(vehicle.invulnerableRemainingSeconds * 18) % 2 === 0;
    bodyGroup.visible = !blinkHidden;

    const carriedCount = vehicle.carriedSurvivors.length;
    for (let index = 0; index < passengerDots.length; index += 1) {
      passengerDots[index].visible = index < carriedCount;
    }

    // 同步随车暖黄灯光与车底停驻蓄力光环。
    this.vehicleWarmLight.position.set(vehicle.positionX, 4.4, vehicle.positionZ - 1.2);
    const showBracingRing =
      missionState.phase === 'playing' &&
      (vehicle.isBracingStationary || vehicle.explosiveOvercharged);
    this.bracingChargeRing.visible = showBracingRing;
    if (showBracingRing) {
      const chargeProgress = vehicle.explosiveOvercharged
        ? 1.0
        : Math.min(
            1,
            vehicle.stationarySeconds / WEAPON_RULES.cooldownTactics.stationaryOverchargeSeconds,
          );
      const ringScale = vehicle.explosiveOvercharged
        ? 1.02 + Math.sin(missionState.elapsedSeconds * 12) * 0.06
        : 1.28 - chargeProgress * 0.28;
      this.bracingChargeRing.position.set(vehicle.positionX, 0.14, vehicle.positionZ);
      this.bracingChargeRing.scale.set(ringScale, ringScale, 1);
      this.bracingChargeRing.material.opacity = 0.35 + chargeProgress * 0.6;
    }
  }

  /**
   * 同步油桶、拘押所和撤离坪的存活状态与信标动画。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncEnvironmentProps(missionState) {
    for (const barrel of missionState.explosiveBarrels) {
      const barrelMesh = this.barrelMeshes.get(barrel.id);
      if (barrelMesh) {
        barrelMesh.visible = !barrel.destroyed;
      }
    }

    for (const prisonCamp of missionState.prisonCamps) {
      const bundle = this.prisonCampBundles.get(prisonCamp.id);
      if (bundle) {
        bundle.intactGroup.visible = !prisonCamp.destroyed;
        if (!prisonCamp.destroyed) {
          bundle.beaconMesh.rotation.y = missionState.elapsedSeconds * 2.5;
          bundle.beaconMesh.position.y = 3.35 + Math.sin(missionState.elapsedSeconds * 4.5) * 0.22;
        }
      }
    }

    for (const extractionPad of missionState.extractionPads) {
      const bundle = this.extractionPadBundles.get(extractionPad.id);
      if (bundle) {
        const pulseScale = 1.0 + Math.sin(extractionPad.activePulseSeconds * 4.0) * 0.05;
        bundle.ringMesh.scale.set(pulseScale, pulseScale, 1);
        const chopperVisible = extractionPad.chopperAltitude < 18.8;
        bundle.chopperGroup.visible = chopperVisible;
        if (chopperVisible) {
          bundle.chopperGroup.position.y = extractionPad.chopperAltitude;
          bundle.rotorGroup.rotation.y = extractionPad.chopperRotorAngleRadians;
        }
      }
    }
  }

  /**
   * 同步天启敌军单位的网格创建、位置更新与击毁隐藏。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncEnemies(missionState) {
    const aliveIds = new Set();
    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      aliveIds.add(enemy.id);
      let enemyMesh = this.enemyMeshes.get(enemy.id);
      if (!enemyMesh) {
        enemyMesh = this.meshFactory.createEnemyMesh(enemy);
        this.enemyMeshes.set(enemy.id, enemyMesh);
        this.worldRoot.add(enemyMesh);
      }
      enemyMesh.position.set(enemy.positionX, 0, enemy.positionZ);
      enemyMesh.rotation.y = enemy.headingRadians;
      const scalePulse = enemy.hitFlashRemainingSeconds > 0 ? 1.08 : 1.0;
      enemyMesh.scale.set(scalePulse, scalePulse, scalePulse);
    }

    for (const [enemyId, enemyMesh] of this.enemyMeshes.entries()) {
      if (!aliveIds.has(enemyId)) {
        this.worldRoot.remove(enemyMesh);
        this.enemyMeshes.delete(enemyId);
      }
    }
  }

  /**
   * 同步地面奔跑的幸存者网格。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncSurvivors(missionState) {
    const activeIds = new Set();
    for (const survivor of missionState.survivors) {
      activeIds.add(survivor.id);
      let survivorMesh = this.survivorMeshes.get(survivor.id);
      if (!survivorMesh) {
        survivorMesh = this.meshFactory.createSurvivorMesh(survivor);
        this.survivorMeshes.set(survivor.id, survivorMesh);
        this.worldRoot.add(survivorMesh);
      }
      const bounceHeight = Math.abs(Math.sin(survivor.wavePhaseSeconds)) * 0.25;
      survivorMesh.position.set(survivor.positionX, bounceHeight, survivor.positionZ);
    }

    for (const [survivorId, survivorMesh] of this.survivorMeshes.entries()) {
      if (!activeIds.has(survivorId)) {
        this.worldRoot.remove(survivorMesh);
        this.survivorMeshes.delete(survivorId);
      }
    }
  }

  /**
   * 同步全部飞行中弹体网格。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncProjectiles(missionState) {
    const activeIds = new Set();
    for (const projectile of missionState.projectiles) {
      activeIds.add(projectile.id);
      let projectileMesh = this.projectileMeshes.get(projectile.id);
      if (!projectileMesh) {
        projectileMesh = this.meshFactory.createProjectileMesh(projectile);
        this.projectileMeshes.set(projectile.id, projectileMesh);
        this.worldRoot.add(projectileMesh);
      }
      projectileMesh.position.set(
        projectile.positionX,
        projectile.positionY,
        projectile.positionZ,
      );
    }

    for (const [projectileId, projectileMesh] of this.projectileMeshes.entries()) {
      if (!activeIds.has(projectileId)) {
        this.worldRoot.remove(projectileMesh);
        this.projectileMeshes.delete(projectileId);
      }
    }
  }

  /**
   * 同步范围爆炸球体的膨胀与淡出动画。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  syncExplosions(missionState) {
    const activeIds = new Set();
    for (const explosion of missionState.explosions) {
      activeIds.add(explosion.id);
      let explosionMesh = this.explosionMeshes.get(explosion.id);
      if (!explosionMesh) {
        explosionMesh = this.meshFactory.createExplosionMesh(explosion.radius);
        this.explosionMeshes.set(explosion.id, explosionMesh);
        this.worldRoot.add(explosionMesh);
      }
      const progress = 1 - explosion.remainingSeconds / explosion.durationSeconds;
      const scale = 0.55 + progress * 1.45;
      explosionMesh.position.set(explosion.positionX, 0.85, explosion.positionZ);
      explosionMesh.scale.set(scale, scale, scale);
      explosionMesh.material.opacity = Math.max(0, (1 - progress) * 0.78);
    }

    for (const [explosionId, explosionMesh] of this.explosionMeshes.entries()) {
      if (!activeIds.has(explosionId)) {
        this.worldRoot.remove(explosionMesh);
        explosionMesh.geometry.dispose();
        explosionMesh.material.dispose();
        this.explosionMeshes.delete(explosionId);
      }
    }
  }

  /**
   * 平滑更新斜俯视角跟踪镜头与阴影日光锚点（横竖屏分别匹配最佳视野高度与前瞻距离）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} frameDeltaSeconds - 帧间隔（秒）。
   * @returns {void}
   */
  syncCameraPosition(missionState, frameDeltaSeconds) {
    const vehicle = missionState.vehicle;
    const halfWidth = missionState.levelDefinition.width * 0.5;
    const lateralClampRatio = this.isPortraitViewport ? 0.72 : 0.55;
    const clampedTargetX = Math.max(
      -halfWidth * lateralClampRatio,
      Math.min(halfWidth * lateralClampRatio, vehicle.positionX),
    );
    const lookAheadNorth = this.isPortraitViewport
      ? CAMERA_SETTINGS.portraitLookAheadNorth
      : CAMERA_SETTINGS.lookAheadNorth;
    const heightOffset = this.isPortraitViewport
      ? CAMERA_SETTINGS.portraitHeightOffset
      : CAMERA_SETTINGS.heightOffset;
    const southOffset = this.isPortraitViewport
      ? CAMERA_SETTINGS.portraitSouthOffset
      : CAMERA_SETTINGS.southOffset;

    const desiredFocusX = clampedTargetX;
    const desiredFocusZ = vehicle.positionZ - lookAheadNorth;

    const smoothingFactor = Math.min(1, frameDeltaSeconds * CAMERA_SETTINGS.followSmoothing);
    this.cameraFocusPoint.x += (desiredFocusX - this.cameraFocusPoint.x) * smoothingFactor;
    this.cameraFocusPoint.z += (desiredFocusZ - this.cameraFocusPoint.z) * smoothingFactor;

    const impulse = this.feedbackController.update(Math.max(0, Math.min(0.05, frameDeltaSeconds)));
    this.camera.position.set(
      this.cameraFocusPoint.x + impulse.offset.x * 2.2,
      heightOffset + impulse.offset.y * 2.2,
      this.cameraFocusPoint.z + southOffset,
    );
    this.camera.lookAt(this.cameraFocusPoint.x, 0.4, this.cameraFocusPoint.z);

    // 动态移动太阳阴影中心跟随玩家，保证整个 180 米战区阴影都锐利清晰。
    this.sunLight.position.set(
      this.cameraFocusPoint.x + 24,
      46,
      this.cameraFocusPoint.z + 22,
    );
    this.sunLight.target.position.set(this.cameraFocusPoint.x, 0, this.cameraFocusPoint.z);
    this.sunLight.target.updateMatrixWorld();
  }

  /**
   * 同步地面 3 选 1 强化空投底座、第 7 房服务台、北侧 3 道路线闸门与近战电锯旋转表现。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} frameDeltaSeconds - 帧间隔（秒）。
   * @returns {void}
   */
  syncGroundPedestalsAndGates(missionState, frameDeltaSeconds) {
    if (this.meleeRamAttachment) {
      this.meleeRamAttachment.leftSaw.rotation.y += frameDeltaSeconds * 16;
      this.meleeRamAttachment.rightSaw.rotation.y -= frameDeltaSeconds * 16;
    }

    const activePedestalIds = new Set();
    for (const pedestal of missionState.groundPedestals ?? []) {
      if (pedestal.consumed) {
        continue;
      }
      activePedestalIds.add(pedestal.id);
      let visual = this.groundPedestalVisuals.get(pedestal.id);
      if (!visual) {
        visual = this.roomVisualFactory.createGroundPedestalVisual(pedestal);
        this.groundPedestalVisuals.set(pedestal.id, visual);
        this.worldRoot.add(visual.rootGroup);
      }

      // 落地展开动画（0.6s 内自空中降落，视觉直观提示防误触保护期）
      const deployRatio =
        pedestal.deployDurationSeconds > 0
          ? pedestal.deployRemainingSeconds / pedestal.deployDurationSeconds
          : 0;
      visual.rootGroup.position.set(
        pedestal.positionX,
        0.05 + deployRatio * 6.5,
        pedestal.positionZ,
      );
      visual.coreCube.rotation.y += frameDeltaSeconds * 2.6;
      visual.coreCube.position.y = 1.65 + Math.sin(missionState.elapsedSeconds * 3.8) * 0.22;

      const confirmProgress = Math.max(
        0.01,
        Math.min(1, pedestal.confirmElapsedSeconds / Math.max(0.05, pedestal.confirmRequiredSeconds)),
      );
      visual.confirmRing.scale.set(confirmProgress, confirmProgress, 1);
    }

    for (const [pedestalId, visual] of this.groundPedestalVisuals.entries()) {
      if (!activePedestalIds.has(pedestalId)) {
        this.worldRoot.remove(visual.rootGroup);
        this.groundPedestalVisuals.delete(pedestalId);
      }
    }

    const activeGateIds = new Set();
    for (const gate of missionState.routeGates ?? []) {
      if (!gate.active) {
        continue;
      }
      activeGateIds.add(gate.id);
      let visual = this.routeGateVisuals.get(gate.id);
      if (!visual) {
        visual = this.roomVisualFactory.createNorthernGateVisual(gate);
        this.routeGateVisuals.set(gate.id, visual);
        this.worldRoot.add(visual.rootGroup);
      }
      visual.energyCurtain.material.opacity =
        0.3 + Math.sin(missionState.elapsedSeconds * 4.5) * 0.12;
    }

    for (const [gateId, visual] of this.routeGateVisuals.entries()) {
      if (!activeGateIds.has(gateId)) {
        this.worldRoot.remove(visual.rootGroup);
        this.routeGateVisuals.delete(gateId);
      }
    }
  }

  /**
   * 清理旧关卡挂在 worldRoot 下的全部对象与索引表。
   * @returns {void}
   */
  clearWorldObjects() {
    while (this.worldRoot.children.length > 0) {
      this.worldRoot.remove(this.worldRoot.children[0]);
    }
    this.barrelMeshes.clear();
    this.prisonCampBundles.clear();
    this.extractionPadBundles.clear();
    this.enemyMeshes.clear();
    this.survivorMeshes.clear();
    this.projectileMeshes.clear();
    this.explosionMeshes.clear();
    this.groundPedestalVisuals.clear();
    this.routeGateVisuals.clear();
    this.entityHealthBars.clear();
    this.fortressSearchlights = [];
    this.meleeRamAttachment = null;
    this.playerVehicleBundle = null;
  }
}
