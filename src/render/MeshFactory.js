/**
 * 3D 程序化模型工厂。
 * 原因：基于 vendor/VisualKit.js 构建带倒角与 PBR 材质的 719 载具、天启机械、拘押所与撤离坪，
 *       避免粗糙直角方块，在无外部 GLB 模型时仍具备清晰的俯视角剪影与废土工业质感。
 */
import * as THREE from '../../vendor/three.module.min.js';
import {
  MaterialPreset,
  SurfacePattern,
  createContactShadow,
  createMaterial,
  createRoundedBox,
  createSurfaceMaterial,
} from '../../vendor/VisualKit.js';

export class MeshFactory {
  /**
   * 构造模型工厂并预创建复用材质，同时支持注入可选外部 GLB 模型库。
   * @param {import('./ExternalModelLibrary.js').ExternalModelLibrary | null} [externalModelLibrary] - 可选外部模型库。
   */
  constructor(externalModelLibrary = null) {
    this.externalModelLibrary = externalModelLibrary;
    this.materials = {
      wastelandGround: createSurfaceMaterial({
        pattern: SurfacePattern.CONCRETE,
        color: '#4e4c49',
        jointColor: '#363532',
        roughness: [0.85, 0.96],
        repeat: [12, 32],
      }),
      crackedRoad: createSurfaceMaterial({
        pattern: SurfacePattern.BLOCKWORK,
        color: '#30343b',
        jointColor: '#1f2228',
        roughness: [0.82, 0.94],
        repeat: [2, 26],
      }),
      roadMarking: createMaterial(MaterialPreset.CONCRETE, { color: '#c4b28a' }),
      ruinConcrete: createMaterial(MaterialPreset.CONCRETE, { color: '#7a7772' }),
      steelBunker: createMaterial(MaterialPreset.GUNMETAL, { color: '#424952' }),
      rubberTire: createMaterial(MaterialPreset.RUBBER, { color: '#1b1d21' }),
      redCloakAccent: createMaterial(MaterialPreset.CLOTH, { color: '#c4322b' }),
      warmBeacon: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#ffd166',
        emissive: '#ffb703',
        emissiveIntensity: 1.5,
      }),
      apocalypseArmor: createMaterial(MaterialPreset.GUNMETAL, { color: '#242931' }),
      apocalypseTrim: createMaterial(MaterialPreset.METAL, { color: '#58606d' }),
      neonBlueSensor: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#4fd1ff',
        emissive: '#22b8ff',
        emissiveIntensity: 1.8,
      }),
      threatCrimson: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#ff4d4d',
        emissive: '#e62e2e',
        emissiveIntensity: 1.9,
      }),
      hazardBarrel: createMaterial(MaterialPreset.PAINTED_METAL, { color: '#b83c2a' }),
      hazardStripe: createMaterial(MaterialPreset.PAINTED_METAL, { color: '#e6b83c' }),
      prisonCage: createMaterial(MaterialPreset.METAL, { color: '#5b636e' }),
      survivorRegular: createMaterial(MaterialPreset.CLOTH, { color: '#e6c373' }),
      survivorCaptain: createMaterial(MaterialPreset.CLOTH, { color: '#d9382e' }),
      survivorHead: createMaterial(MaterialPreset.PLASTIC, { color: '#f0cfa5' }),
      playerBullet: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#ffe484',
        emissive: '#ffb703',
        emissiveIntensity: 2.0,
      }),
      playerExplosive: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#ff9642',
        emissive: '#ff5e1a',
        emissiveIntensity: 2.2,
      }),
      enemyShell: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#ff4f6d',
        emissive: '#e01e37',
        emissiveIntensity: 2.1,
      }),
      hitFlash: createMaterial(MaterialPreset.EMISSIVE, {
        color: '#ffffff',
        emissive: '#ffe9b8',
        emissiveIntensity: 2.0,
      }),
    };
  }

  /**
   * 构建战区地面、中央干道与左右边境残垣。
   * @param {Record<string, any>} levelDefinition - 关卡定义。
   * @returns {THREE.Group} 地面场景组。
   */
  createBattlefieldTerrain(levelDefinition) {
    const terrainGroup = new THREE.Group();
    const width = levelDefinition.width;
    const length = levelDefinition.length;

    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 36, length + 44),
      this.materials.wastelandGround,
    );
    groundMesh.rotation.x = -Math.PI * 0.5;
    groundMesh.position.set(0, 0, -length * 0.5);
    groundMesh.receiveShadow = true;
    terrainGroup.add(groundMesh);

    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(levelDefinition.roadWidth, length),
      this.materials.crackedRoad,
    );
    roadMesh.rotation.x = -Math.PI * 0.5;
    roadMesh.position.set(0, 0.02, -length * 0.5);
    roadMesh.receiveShadow = true;
    terrainGroup.add(roadMesh);

    // 绘制风化道路虚线，强化玩家向北推进的速度感。
    const dashGeometry = new THREE.PlaneGeometry(0.45, 3.2);
    for (let positionZ = -4; positionZ > -length + 8; positionZ -= 8) {
      const dashMesh = new THREE.Mesh(dashGeometry, this.materials.roadMarking);
      dashMesh.rotation.x = -Math.PI * 0.5;
      dashMesh.position.set(0, 0.04, positionZ);
      terrainGroup.add(dashMesh);
    }

    // 绘制东西两翼废土隔离墙，让边界清晰可见。
    const wallMaterial = this.materials.ruinConcrete;
    const sideWallGeometry = new THREE.BoxGeometry(2.4, 2.2, length + 4);
    for (const sideSign of [-1, 1]) {
      const sideWall = new THREE.Mesh(sideWallGeometry, wallMaterial);
      sideWall.position.set(sideSign * (width * 0.5 + 1.2), 1.1, -length * 0.5);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      terrainGroup.add(sideWall);
    }

    // 北端要塞防线背墙，烘托关底天启据点压迫感。
    const fortressBackdrop = new THREE.Mesh(
      new THREE.BoxGeometry(width + 4, 5.5, 4.0),
      this.materials.steelBunker,
    );
    fortressBackdrop.position.set(0, 2.75, -length - 1.5);
    fortressBackdrop.castShadow = true;
    fortressBackdrop.receiveShadow = true;
    terrainGroup.add(fortressBackdrop);

    return terrainGroup;
  }

  /**
   * 构建 719 玩家载具 3D 组合模型（含底盘、红披风涂装、车轮与可独立旋转炮塔）。
   * @param {Record<string, any>} vehicleProfile - 载具配置。
   * @returns {{ rootGroup: THREE.Group, bodyGroup: THREE.Group, turretGroup: THREE.Group, passengerDots: THREE.Mesh[] }}
   */
  createPlayerVehicleMesh(vehicleProfile) {
    const rootGroup = new THREE.Group();
    const bodyGroup = new THREE.Group();
    rootGroup.add(bodyGroup);

    const isArmored = vehicleProfile.id === 'agency_armored_shield';
    const width = vehicleProfile.dimensions.width;
    const height = vehicleProfile.dimensions.height;
    const length = vehicleProfile.dimensions.length;

    const externalVehicleModel = this.externalModelLibrary?.cloneModel(vehicleProfile.id);
    if (externalVehicleModel) {
      bodyGroup.add(externalVehicleModel);
    } else {
      const chassisMaterial = createMaterial(MaterialPreset.PAINTED_METAL, {
        color: vehicleProfile.chassisColor,
      });

      const lowerHull = createRoundedBox({
        width,
        height: height * 0.65,
        depth: length,
        radius: 0.14,
        material: chassisMaterial,
      });
      lowerHull.position.y = 0.72;
      lowerHull.castShadow = true;
      lowerHull.receiveShadow = true;
      bodyGroup.add(lowerHull);

      const redStripe = createRoundedBox({
        width: width + 0.08,
        height: 0.18,
        depth: length * 0.72,
        radius: 0.04,
        material: this.materials.redCloakAccent,
      });
      redStripe.position.set(0, 0.96, 0.1);
      bodyGroup.add(redStripe);

      const cabinMesh = createRoundedBox({
        width: width * 0.78,
        height: height * 0.55,
        depth: length * (isArmored ? 0.62 : 0.45),
        radius: 0.12,
        material: isArmored ? this.materials.steelBunker : chassisMaterial,
      });
      cabinMesh.position.set(0, 1.32, 0.2);
      cabinMesh.castShadow = true;
      bodyGroup.add(cabinMesh);

      const headlightGeometry = new THREE.BoxGeometry(0.28, 0.18, 0.12);
      for (const sideSign of [-1, 1]) {
        const headlight = new THREE.Mesh(headlightGeometry, this.materials.warmBeacon);
        headlight.position.set(sideSign * (width * 0.34), 0.85, -length * 0.5);
        bodyGroup.add(headlight);
      }

      const wheelOffsetsZ = isArmored
        ? [-length * 0.34, 0, length * 0.34]
        : [-length * 0.32, length * 0.32];
      const wheelGeometry = new THREE.CylinderGeometry(0.45, 0.45, 0.36, 14);
      wheelGeometry.rotateZ(Math.PI * 0.5);
      for (const offsetZ of wheelOffsetsZ) {
        for (const sideSign of [-1, 1]) {
          const wheel = new THREE.Mesh(wheelGeometry, this.materials.rubberTire);
          wheel.position.set(sideSign * (width * 0.5 + 0.12), 0.45, offsetZ);
          wheel.castShadow = true;
          bodyGroup.add(wheel);
        }
      }
    }

    // 独立旋转武器炮塔（加载外部载具模型时置于车顶，确保瞄准方向始终清晰可见）。
    const turretGroup = new THREE.Group();
    turretGroup.position.set(0, externalVehicleModel ? (isArmored ? 2.55 : 2.0) : 1.65, 0.05);
    const turretBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.58, 0.32, 12),
      this.materials.steelBunker,
    );
    turretGroup.add(turretBase);

    const machineGunBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 1.45, 8),
      this.materials.apocalypseTrim,
    );
    machineGunBarrel.rotation.x = Math.PI * 0.5;
    machineGunBarrel.position.set(-0.22, 0.08, -0.82);
    turretGroup.add(machineGunBarrel);

    const launcherTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 1.15, 10),
      this.materials.redCloakAccent,
    );
    launcherTube.rotation.x = Math.PI * 0.5;
    launcherTube.position.set(0.26, 0.12, -0.62);
    turretGroup.add(launcherTube);
    bodyGroup.add(turretGroup);

    // 车顶搭载幸存者指示灯点，直观反馈车内已救人数。
    const passengerDots = [];
    const dotGeometry = new THREE.SphereGeometry(0.12, 8, 8);
    const dotHeight = externalVehicleModel ? (isArmored ? 2.95 : 2.38) : 1.92;
    for (let index = 0; index < vehicleProfile.passengerCapacity; index += 1) {
      const dotMesh = new THREE.Mesh(dotGeometry, this.materials.warmBeacon);
      const column = index % 4;
      const row = Math.floor(index / 4);
      dotMesh.position.set(-0.45 + column * 0.3, dotHeight, 0.55 + row * 0.28);
      dotMesh.visible = false;
      bodyGroup.add(dotMesh);
      passengerDots.push(dotMesh);
    }

    const shadowPlane = createContactShadow({ radius: vehicleProfile.collisionRadius * 1.45 });
    shadowPlane.position.y = 0.03;
    rootGroup.add(shadowPlane);

    return { rootGroup, bodyGroup, turretGroup, passengerDots };
  }

  /**
   * 构建静态障碍物模型（优先采用外部路障模型并按障碍物宽度平铺，缺失时使用程序化残垣掩体）。
   * @param {Record<string, any>} obstacle - 障碍物数据。
   * @returns {THREE.Object3D} 障碍物网格或组。
   */
  createObstacleMesh(obstacle) {
    const modelKey = obstacle.kind === 'steel_bunker' ? 'obstacle_bunker' : 'obstacle_barricade';
    const externalObstacle = this.externalModelLibrary?.cloneModel(modelKey);
    if (externalObstacle) {
      const group = new THREE.Group();
      const segmentWidth = obstacle.kind === 'steel_bunker' ? 4.4 : 3.8;
      const segmentCount = Math.max(1, Math.round(obstacle.width / segmentWidth));
      for (let index = 0; index < segmentCount; index += 1) {
        const piece =
          index === 0 ? externalObstacle : this.externalModelLibrary.cloneModel(modelKey);
        const offsetX =
          segmentCount === 1
            ? 0
            : -obstacle.width * 0.34 + (index / (segmentCount - 1)) * obstacle.width * 0.68;
        piece.position.set(offsetX, 0, 0);
        group.add(piece);
      }
      group.position.set(obstacle.positionX, 0, obstacle.positionZ);
      return group;
    }

    const material =
      obstacle.kind === 'steel_bunker' ? this.materials.steelBunker : this.materials.ruinConcrete;
    const mesh = createRoundedBox({
      width: obstacle.width,
      height: obstacle.height,
      depth: obstacle.depth,
      radius: 0.16,
      material,
    });
    mesh.position.set(obstacle.positionX, obstacle.height * 0.5, obstacle.positionZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * 构建可引爆油桶 3D 模型（优先使用 Synty 危化油桶模型）。
   * @param {Record<string, any>} barrel - 油桶数据。
   * @returns {THREE.Group} 油桶网格组。
   */
  createBarrelMesh(barrel) {
    const group = new THREE.Group();
    const externalBarrel = this.externalModelLibrary?.cloneModel('explosive_barrel');
    if (externalBarrel) {
      group.add(externalBarrel);
    } else {
      const cylinder = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.65, 1.55, 12),
        this.materials.hazardBarrel,
      );
      cylinder.position.y = 0.78;
      cylinder.castShadow = true;
      group.add(cylinder);

      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.66, 0.28, 12),
        this.materials.hazardStripe,
      );
      stripe.position.y = 0.85;
      group.add(stripe);
    }

    group.position.set(barrel.positionX, 0, barrel.positionZ);
    return group;
  }

  /**
   * 构建天启拘押所（含完整钢笼/沙袋工事与炸毁后的废墟底座）。
   * @param {Record<string, any>} prisonCamp - 拘押所数据。
   * @returns {{ rootGroup: THREE.Group, intactGroup: THREE.Group, beaconMesh: THREE.Mesh }}
   */
  createPrisonCampMesh(prisonCamp) {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(prisonCamp.positionX, 0, prisonCamp.positionZ);

    const foundation = createRoundedBox({
      width: prisonCamp.width + 0.4,
      height: 0.25,
      depth: prisonCamp.depth + 0.4,
      radius: 0.06,
      material: this.materials.ruinConcrete,
    });
    foundation.position.y = 0.12;
    foundation.receiveShadow = true;
    rootGroup.add(foundation);

    const intactGroup = new THREE.Group();
    const externalPrison = this.externalModelLibrary?.cloneModel('prison_camp');
    if (externalPrison) {
      externalPrison.position.y = 0.2;
      intactGroup.add(externalPrison);
    } else {
      const roof = createRoundedBox({
        width: prisonCamp.width,
        height: 0.42,
        depth: prisonCamp.depth,
        radius: 0.1,
        material: this.materials.steelBunker,
      });
      roof.position.y = 2.65;
      roof.castShadow = true;
      intactGroup.add(roof);

      const pillarGeometry = new THREE.BoxGeometry(0.32, 2.4, 0.32);
      for (const signX of [-1, 1]) {
        for (const signZ of [-1, 1]) {
          const pillar = new THREE.Mesh(pillarGeometry, this.materials.prisonCage);
          pillar.position.set(
            signX * (prisonCamp.width * 0.44),
            1.35,
            signZ * (prisonCamp.depth * 0.42),
          );
          pillar.castShadow = true;
          intactGroup.add(pillar);
        }
      }
    }

    const beaconColor = prisonCamp.includesCaptain
      ? this.materials.redCloakAccent
      : this.materials.warmBeacon;
    const beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), beaconColor);
    beaconMesh.position.set(0, 3.6, 0);
    intactGroup.add(beaconMesh);

    rootGroup.add(intactGroup);
    return { rootGroup, intactGroup, beaconMesh };
  }

  /**
   * 构建 719 撤离坪与配套 719 救援运输直升机（优先加载 Synty 停机坪与军用运输直升机 GLB）。
   * @param {Record<string, any>} extractionPad - 撤离坪数据。
   * @returns {{ rootGroup: THREE.Group, ringMesh: THREE.Mesh, chopperGroup: THREE.Group, rotorGroup: THREE.Group }}
   */
  createExtractionPadMesh(extractionPad) {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(extractionPad.positionX, 0.05, extractionPad.positionZ);

    const externalPad = this.externalModelLibrary?.cloneModel('extraction_pad');
    if (externalPad) {
      rootGroup.add(externalPad);
    } else {
      const padBase = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.4, 0.12, 24),
        this.materials.steelBunker,
      );
      padBase.receiveShadow = true;
      rootGroup.add(padBase);

      const crossBarA = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.06, 0.45),
        this.materials.redCloakAccent,
      );
      crossBarA.position.y = 0.08;
      rootGroup.add(crossBarA);

      const crossBarB = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.06, 3.4),
        this.materials.redCloakAccent,
      );
      crossBarB.position.y = 0.08;
      rootGroup.add(crossBarB);
    }

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(3.5, 4.1, 32),
      this.materials.warmBeacon,
    );
    ringMesh.rotation.x = -Math.PI * 0.5;
    ringMesh.position.y = 0.14;
    rootGroup.add(ringMesh);

    const chopperGroup = new THREE.Group();
    chopperGroup.position.set(0, extractionPad.chopperAltitude ?? 20, 0);

    const rotorGroup = new THREE.Group();
    const externalChopper = this.externalModelLibrary?.cloneModel('rescue_chopper');
    if (externalChopper) {
      chopperGroup.add(externalChopper);
      rotorGroup.position.set(0, 3.25, 0);
      const bladeMaterial = this.materials.apocalypseTrim;
      rotorGroup.add(new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.08, 0.3), bladeMaterial));
      rotorGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 8.0), bladeMaterial));
      chopperGroup.add(rotorGroup);
    } else {
      const fuselage = createRoundedBox({
        width: 2.2,
        height: 1.5,
        depth: 5.0,
        radius: 0.25,
        material: this.materials.steelBunker,
      });
      fuselage.castShadow = true;
      chopperGroup.add(fuselage);

      const redBannerStripe = createRoundedBox({
        width: 2.28,
        height: 0.28,
        depth: 3.4,
        radius: 0.06,
        material: this.materials.redCloakAccent,
      });
      redBannerStripe.position.y = 0.1;
      chopperGroup.add(redBannerStripe);

      const tailBoom = createRoundedBox({
        width: 0.6,
        height: 0.55,
        depth: 3.4,
        radius: 0.1,
        material: this.materials.steelBunker,
      });
      tailBoom.position.set(0, 0.25, 3.6);
      chopperGroup.add(tailBoom);

      const searchlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        this.materials.warmBeacon,
      );
      searchlight.position.set(0, -0.68, -1.6);
      chopperGroup.add(searchlight);

      rotorGroup.position.set(0, 1.05, 0);
      const bladeMaterial = this.materials.apocalypseTrim;
      rotorGroup.add(new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.34), bladeMaterial));
      rotorGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 7.2), bladeMaterial));
      chopperGroup.add(rotorGroup);
    }

    chopperGroup.visible = false;
    rootGroup.add(chopperGroup);

    return { rootGroup, ringMesh, chopperGroup, rotorGroup };
  }

  /**
   * 构建地面奔跑幸存者模型（普通幸存者暖黄服，红标队长佩戴深红披风肩标）。
   * @param {Record<string, any>} survivor - 幸存者状态。
   * @returns {THREE.Group} 幸存者网格组。
   */
  createSurvivorMesh(survivor) {
    const group = new THREE.Group();
    const bodyMaterial = survivor.isCaptain
      ? this.materials.survivorCaptain
      : this.materials.survivorRegular;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.95, 8), bodyMaterial);
    torso.position.y = 0.65;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), this.materials.survivorHead);
    head.position.y = 1.32;
    group.add(head);

    if (survivor.isCaptain) {
      const beaconHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.62, 16),
        this.materials.warmBeacon,
      );
      beaconHalo.rotation.x = -Math.PI * 0.5;
      beaconHalo.position.y = 0.08;
      group.add(beaconHalo);
    }

    return group;
  }

  /**
   * 按敌军类型构建对应天启机械 3D 模型。
   * @param {Record<string, any>} enemy - 敌军实体数据。
   * @returns {THREE.Group} 敌军网格组。
   */
  createEnemyMesh(enemy) {
    const group = new THREE.Group();

    if (enemy.enemyTypeId === 'steel_fang_hound') {
      const externalHound = this.externalModelLibrary?.cloneModel('enemy_hound');
      if (externalHound) {
        group.add(externalHound);
      } else {
        const body = createRoundedBox({
          width: 1.0,
          height: 0.72,
          depth: 1.75,
          radius: 0.12,
          material: this.materials.apocalypseArmor,
        });
        body.position.y = 0.58;
        body.castShadow = true;
        group.add(body);
      }
      const sensorEye = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.2, 0.16),
        this.materials.threatCrimson,
      );
      sensorEye.position.set(0, externalHound ? 1.1 : 0.72, -0.88);
      group.add(sensorEye);
    } else if (enemy.enemyTypeId === 'gunner_hunter') {
      const externalGunner = this.externalModelLibrary?.cloneModel('enemy_gunner');
      if (externalGunner) {
        externalGunner.position.y = 0.35;
        group.add(externalGunner);
      } else {
        const chassis = createRoundedBox({
          width: 1.25,
          height: 1.4,
          depth: 1.1,
          radius: 0.14,
          material: this.materials.apocalypseArmor,
        });
        chassis.position.y = 1.0;
        chassis.castShadow = true;
        group.add(chassis);

        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.12, 1.35, 8),
          this.materials.apocalypseTrim,
        );
        barrel.rotation.x = Math.PI * 0.5;
        barrel.position.set(0.58, 1.05, -0.75);
        group.add(barrel);
      }
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.22, 0.2),
        this.materials.neonBlueSensor,
      );
      visor.position.set(0, externalGunner ? 1.85 : 1.45, -0.58);
      group.add(visor);
    } else if (enemy.enemyTypeId === 'radar_spider') {
      const externalRadar = this.externalModelLibrary?.cloneModel('enemy_radar_spider');
      if (externalRadar) {
        group.add(externalRadar);
      } else {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 12, 10),
          this.materials.apocalypseArmor,
        );
        dome.scale.set(1.1, 0.65, 1.1);
        dome.position.y = 0.8;
        dome.castShadow = true;
        group.add(dome);
      }
      const radarRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.12, 8, 16),
        this.materials.neonBlueSensor,
      );
      radarRing.rotation.x = Math.PI * 0.5;
      radarRing.position.y = externalRadar ? 2.5 : 1.25;
      group.add(radarRing);
    } else if (enemy.behavior === 'turret') {
      const isFortressSide = enemy.enemyTypeId === 'fortress_side_turret';
      const scale = isFortressSide ? 1.22 : 1.0;
      const turretModelKey = isFortressSide ? 'enemy_fortress_turret' : 'enemy_turret';
      const externalTurret = this.externalModelLibrary?.cloneModel(turretModelKey, isFortressSide ? 1.0 : scale);
      if (externalTurret) {
        group.add(externalTurret);
      } else {
        const bunker = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45 * scale, 1.75 * scale, 1.25 * scale, 8),
          this.materials.apocalypseArmor,
        );
        bunker.position.y = 0.65 * scale;
        bunker.castShadow = true;
        group.add(bunker);

        const turretHead = createRoundedBox({
          width: 1.55 * scale,
          height: 0.9 * scale,
          depth: 1.65 * scale,
          radius: 0.12,
          material: this.materials.apocalypseTrim,
        });
        turretHead.position.y = 1.55 * scale;
        group.add(turretHead);

        const cannonBarrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22 * scale, 0.28 * scale, 2.2 * scale, 10),
          this.materials.apocalypseArmor,
        );
        cannonBarrel.rotation.x = Math.PI * 0.5;
        cannonBarrel.position.set(0, 1.55 * scale, -1.35 * scale);
        group.add(cannonBarrel);
      }
      const eye = new THREE.Mesh(
        new THREE.BoxGeometry(0.85 * scale, 0.2, 0.2),
        this.materials.threatCrimson,
      );
      eye.position.set(0, (externalTurret ? 2.5 : 1.78) * scale, -0.82 * scale);
      group.add(eye);
    } else {
      // 关底 BOSS：天启原型抹杀者 SRU-PROTO（优先采用重型战车模型 + 暗红能量核 + 霓虹蓝传感器）。
      const externalBoss = this.externalModelLibrary?.cloneModel('enemy_boss');
      if (externalBoss) {
        group.add(externalBoss);
      } else {
        const torso = createRoundedBox({
          width: 4.4,
          height: 3.1,
          depth: 3.6,
          radius: 0.24,
          material: this.materials.apocalypseArmor,
        });
        torso.position.y = 1.8;
        torso.castShadow = true;
        group.add(torso);

        for (const sideSign of [-1, 1]) {
          const shoulderCannon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.4, 2.8, 10),
            this.materials.apocalypseTrim,
          );
          shoulderCannon.rotation.x = Math.PI * 0.5;
          shoulderCannon.position.set(sideSign * 2.15, 2.35, -1.85);
          group.add(shoulderCannon);
        }
      }

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 1),
        this.materials.threatCrimson,
      );
      core.position.set(0, externalBoss ? 4.2 : 2.15, -1.2);
      group.add(core);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.36, 0.3),
        this.materials.neonBlueSensor,
      );
      visor.position.set(0, externalBoss ? 3.55 : 3.05, -1.78);
      group.add(visor);
    }

    const shadowPlane = createContactShadow({ radius: enemy.collisionRadius * 1.35 });
    shadowPlane.position.y = 0.03;
    group.add(shadowPlane);

    return group;
  }

  /**
   * 构建弹体 3D 网格。
   * @param {Record<string, any>} projectile - 弹体状态。
   * @returns {THREE.Mesh} 弹体网格。
   */
  createProjectileMesh(projectile) {
    if (projectile.kind === 'machine_gun') {
      return new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        this.materials.playerBullet,
      );
    }
    if (projectile.kind === 'explosive' || projectile.kind === 'cluster_fragment') {
      const scale = projectile.kind === 'cluster_fragment' ? 0.34 : 0.48;
      return new THREE.Mesh(
        new THREE.OctahedronGeometry(scale, 1),
        this.materials.playerExplosive,
      );
    }
    if (projectile.kind === 'homing_missile') {
      const missileMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.35, 8),
        new THREE.MeshBasicMaterial({ color: '#ff5252' }),
      );
      missileMesh.rotation.x = Math.PI * 0.5;
      return missileMesh;
    }
    return new THREE.Mesh(
      new THREE.SphereGeometry(projectile.radius, 8, 8),
      this.materials.enemyShell,
    );
  }

  /**
   * 构建爆炸冲击波球体网格。
   * @param {number} blastRadius - 爆炸半径。
   * @returns {THREE.Mesh} 爆炸视觉网格。
   */
  createExplosionMesh(blastRadius) {
    const material = new THREE.MeshBasicMaterial({
      color: '#ff9642',
      transparent: true,
      opacity: 0.72,
    });
    return new THREE.Mesh(new THREE.SphereGeometry(blastRadius * 0.55, 16, 12), material);
  }
}
