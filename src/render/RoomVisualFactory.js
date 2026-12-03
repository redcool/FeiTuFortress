/**
 * Roguelite 房间内 3D 零弹窗交互模型工厂。
 * 原因：构建地面 3 选 1 强化空投底座（含世界空间醒目标签牌与悬停确认环）、
 *       北侧 3 道战区路线闸门与近战电锯撞矛车头挂件，无浏览器 Canvas 环境自动降级为几何指示牌。
 */
import * as THREE from '../../vendor/three.module.min.js';

export class RoomVisualFactory {
  /**
   * 生成高对比度 2D Canvas 贴图并包装成面向镜头的 3D 悬浮标牌。
   * @param {{ badgeText: string, titleText: string, subtitleText?: string, accentColor: string }} options - 标牌文案与配色。
   * @returns {THREE.Sprite | null} 悬浮标牌精灵或 null（无 DOM 环境下）。
   */
  createWorldSignSprite(options) {
    if (typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const context = canvas.getContext('2d');
    if (!context) {
      return null;
    }

    context.clearRect(0, 0, canvas.width, canvas.height);

    // 暗钢蓝半透明底卡 + 高亮稀有度边框
    context.fillStyle = 'rgba(14, 21, 30, 0.88)';
    context.strokeStyle = options.accentColor || '#63d2ff';
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(10, 10, 492, 172, 22);
    context.fill();
    context.stroke();

    // 顶栏色条与小标
    context.fillStyle = options.accentColor || '#63d2ff';
    context.font = '700 28px "Segoe UI", "Microsoft YaHei", sans-serif';
    context.textAlign = 'center';
    context.fillText(options.badgeText, 256, 56);

    // 核心大字效果（例如：机枪弹道 +1 / 装甲板 +45）
    context.fillStyle = '#f8fafc';
    context.font = '800 40px "Segoe UI", "Microsoft YaHei", sans-serif';
    context.fillText(options.titleText, 256, 114);

    if (options.subtitleText) {
      context.fillStyle = '#cbd5e1';
      context.font = '600 24px "Segoe UI", "Microsoft YaHei", sans-serif';
      context.fillText(options.subtitleText, 256, 158);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
      }),
    );
    sprite.scale.set(6.8, 2.55, 1);
    sprite.renderOrder = 18;
    return sprite;
  }

  /**
   * 构建地面 3 选 1 强化空投底座或第 7 房整备服务台 3D 组合体。
   * @param {Record<string, any>} pedestal - 底座逻辑对象。
   * @returns {{ rootGroup: THREE.Group, beamMesh: THREE.Mesh, confirmRing: THREE.Mesh, coreCube: THREE.Mesh }}
   */
  createGroundPedestalVisual(pedestal) {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(pedestal.positionX, 0.05, pedestal.positionZ);

    const accentColor = pedestal.accentColor || '#63d2ff';

    const basePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(pedestal.radius * 0.85, pedestal.radius, 0.24, 24),
      new THREE.MeshStandardMaterial({
        color: '#253140',
        metalness: 0.45,
        roughness: 0.55,
      }),
    );
    rootGroup.add(basePlate);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(pedestal.radius * 0.86, pedestal.radius * 1.02, 32),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    outerRing.rotation.x = -Math.PI * 0.5;
    outerRing.position.y = 0.16;
    rootGroup.add(outerRing);

    const confirmRing = new THREE.Mesh(
      new THREE.RingGeometry(0.4, pedestal.radius * 0.82, 32),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      }),
    );
    confirmRing.rotation.x = -Math.PI * 0.5;
    confirmRing.position.y = 0.18;
    confirmRing.scale.set(0.01, 0.01, 1);
    rootGroup.add(confirmRing);

    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.45, 7.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    beamMesh.position.y = 3.6;
    rootGroup.add(beamMesh);

    const coreCube = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 0),
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.7,
        metalness: 0.3,
        roughness: 0.25,
      }),
    );
    coreCube.position.y = 1.65;
    rootGroup.add(coreCube);

    const badgeLine =
      pedestal.kind === 'upgrade'
        ? `[${pedestal.rarityLabelZh ?? '标准'}] ${pedestal.titleZh}`
        : pedestal.titleZh;
    const sprite = this.createWorldSignSprite({
      badgeText: badgeLine,
      titleText: pedestal.shortBadgeZh || pedestal.titleZh,
      subtitleText: '开车驶入光圈即可拾取',
      accentColor,
    });
    if (sprite) {
      sprite.position.set(0, 4.15, 0);
      rootGroup.add(sprite);
    }

    return { rootGroup, beamMesh, confirmRing, coreCube };
  }

  /**
   * 构建北侧战区路线闸门 3D 拱门与目的地发光路标。
   * @param {Record<string, any>} gate - 路线闸门逻辑对象。
   * @returns {{ rootGroup: THREE.Group, energyCurtain: THREE.Mesh }}
   */
  createNorthernGateVisual(gate) {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(gate.positionX, 0, gate.positionZ);

    const accentColor = gate.accentColor || '#56c2ff';
    const pillarMaterial = new THREE.MeshStandardMaterial({
      color: '#2c3642',
      metalness: 0.5,
      roughness: 0.5,
    });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.8, 1.2), pillarMaterial);
      pillar.position.set(side * 2.9, 2.4, 0);
      rootGroup.add(pillar);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.85, 1.3), pillarMaterial);
    lintel.position.set(0, 4.9, 0);
    rootGroup.add(lintel);

    const energyCurtain = new THREE.Mesh(
      new THREE.PlaneGeometry(5.1, 4.3),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    energyCurtain.position.set(0, 2.25, 0);
    rootGroup.add(energyCurtain);

    const padGlow = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 3.0, 24),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      }),
    );
    padGlow.rotation.x = -Math.PI * 0.5;
    padGlow.position.set(0, 0.12, 1.4);
    rootGroup.add(padGlow);

    const sprite = this.createWorldSignSprite({
      badgeText: `▲ ${gate.badgeZh}`,
      titleText: gate.titleZh,
      subtitleText: '开车驶入前往下一房',
      accentColor,
    });
    if (sprite) {
      sprite.position.set(0, 6.2, 0.4);
      rootGroup.add(sprite);
    }

    return { rootGroup, energyCurtain };
  }

  /**
   * 构建装配“近战冲撞槽”时的车头破障电锯/撞矛挂件。
   * @param {number} vehicleLength - 载具车长（米）。
   * @returns {{ rootGroup: THREE.Group, leftSaw: THREE.Mesh, rightSaw: THREE.Mesh }}
   */
  createMeleeRamAttachment(vehicleLength) {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, 0.62, -(vehicleLength * 0.5 + 0.55));

    const bumperBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.42, 0.48),
      new THREE.MeshStandardMaterial({ color: '#b4482f', metalness: 0.65, roughness: 0.35 }),
    );
    rootGroup.add(bumperBar);

    const sawMaterial = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      emissive: '#ff6a33',
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.2,
    });
    const sawGeometry = new THREE.CylinderGeometry(0.68, 0.68, 0.12, 12);

    const leftSaw = new THREE.Mesh(sawGeometry, sawMaterial);
    leftSaw.position.set(-0.78, 0.02, -0.45);
    rootGroup.add(leftSaw);

    const rightSaw = new THREE.Mesh(sawGeometry, sawMaterial);
    rightSaw.position.set(0.78, 0.02, -0.45);
    rootGroup.add(rightSaw);

    return { rootGroup, leftSaw, rightSaw };
  }
}
