/**
 * 战场 3D 粒子与曳光特效调度模块（基于 vendor/VfxKit.js）。
 * 原因：将 GPU 实例化粒子、机枪曳光束、爆炸火球/冲击波/黑烟与轮胎扬尘统一收口到单一职责模块，
 *       既保持 SceneRenderer 简洁，又支持在 Node 无头测试中直接验证特效触发。
 */
import * as THREE from '../../vendor/three.module.min.js';
import { VfxDirector, VfxPreset } from '../../vendor/VfxKit.js';

export class BattlefieldEffects {
  /**
   * 初始化 VfxDirector 并注册全部废土战斗粒子系统与曳光束。
   */
  constructor() {
    this.director = new VfxDirector({ root: 'battlefield_effects', scale: 1.35 });
    this.dustCooldownSeconds = 0;

    this.director.registerAll({
      muzzleFlash: { ...VfxPreset.MUZZLE_FLASH, maxParticles: 90, size: [0.22, 0.5] },
      bulletImpact: { ...VfxPreset.BULLET_IMPACT, maxParticles: 200, size: [0.06, 0.14] },
      explosionFire: { ...VfxPreset.EXPLOSION, maxParticles: 320, size: [0.45, 1.35] },
      explosionSmoke: {
        ...VfxPreset.SMOKE_PLUME,
        maxParticles: 180,
        size: [0.5, 1.2],
        autoStart: false,
      },
      shockRing: { ...VfxPreset.SHOCK_RING, maxParticles: 16, size: [1.4, 2.2] },
      tireDust: { ...VfxPreset.FOOT_DUST, maxParticles: 120, size: [0.22, 0.48] },
      rescueSparkle: { ...VfxPreset.PICKUP_SPARKLE, maxParticles: 140, size: [0.1, 0.22] },
    });

    this.director.registerBeam('machineGunTracer', {
      maxBeams: 28,
      width: 0.14,
      lifetime: 0.08,
      color: '#ffe38c',
      intensity: 2.6,
    });
  }

  /**
   * 返回挂载到 Three.js 场景根节点的特效容器。
   * @returns {THREE.Group}
   */
  getContainer() {
    return this.director.container;
  }

  /**
   * 响应编排器广播的领域事件，触发对应粒子与光束反馈。
   * @param {Record<string, any>} domainEvent - 领域事件。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @returns {void}
   */
  handleDomainEvent(domainEvent, missionState) {
    if (domainEvent.kind === 'machine_gun_fired') {
      const origin = new THREE.Vector3(domainEvent.positionX, 1.35, domainEvent.positionZ);
      this.director.play('muzzleFlash', { position: origin, count: 6, scale: 0.9 });

      const target = missionState.vehicle.lockedMachineGunTarget;
      if (target) {
        const destination = new THREE.Vector3(target.positionX, 1.15, target.positionZ);
        this.director.fireBeam('machineGunTracer', origin, destination);
      }
      return;
    }

    if (domainEvent.kind === 'explosive_fired') {
      const origin = new THREE.Vector3(domainEvent.positionX, 1.5, domainEvent.positionZ);
      const isOvercharged = Boolean(domainEvent.overcharged);
      this.director.play('muzzleFlash', {
        position: origin,
        count: isOvercharged ? 22 : 12,
        scale: isOvercharged ? 1.8 : 1.25,
        colorStart: isOvercharged ? ['#fff8d6', '#ffd166'] : ['#ffcf6a', '#ff7b29'],
      });
      this.director.play('explosionSmoke', { position: origin, count: 8, scale: 0.7 });
      return;
    }

    if (domainEvent.kind === 'explosion') {
      const center = new THREE.Vector3(domainEvent.positionX, 0.9, domainEvent.positionZ);
      const radiusFactor = Math.max(0.8, (domainEvent.radius ?? 4.2) / 4.2);
      this.director.play('explosionFire', {
        position: center,
        count: Math.round(34 * radiusFactor),
        scale: radiusFactor,
      });
      this.director.play('explosionSmoke', {
        position: center,
        count: Math.round(14 * radiusFactor),
        scale: radiusFactor * 1.1,
      });
      this.director.play('shockRing', {
        position: new THREE.Vector3(domainEvent.positionX, 0.25, domainEvent.positionZ),
        count: 1,
        scale: radiusFactor * 1.3,
        colorStart: ['#ffd166'],
      });
      this.director.play('bulletImpact', {
        position: center,
        count: 18,
        scale: radiusFactor * 1.2,
      });
      return;
    }

    if (domainEvent.kind === 'enemy_hit') {
      this.director.play('bulletImpact', {
        position: new THREE.Vector3(domainEvent.positionX, 1.2, domainEvent.positionZ),
        count: 7,
        scale: 0.9,
      });
      return;
    }

    if (domainEvent.kind === 'enemy_destroyed') {
      const isBoss = domainEvent.behavior === 'fortress_boss';
      const center = new THREE.Vector3(domainEvent.positionX, 1.1, domainEvent.positionZ);
      this.director.play('explosionFire', {
        position: center,
        count: isBoss ? 80 : 24,
        scale: isBoss ? 2.2 : 1.0,
      });
      this.director.play('explosionSmoke', {
        position: center,
        count: isBoss ? 30 : 10,
        scale: isBoss ? 2.0 : 0.9,
      });
      if (isBoss) {
        this.director.play('shockRing', {
          position: new THREE.Vector3(domainEvent.positionX, 0.35, domainEvent.positionZ),
          count: 2,
          scale: 2.8,
          colorStart: ['#ff6b4a'],
        });
      }
      return;
    }

    if (domainEvent.kind === 'prison_destroyed') {
      const center = new THREE.Vector3(domainEvent.positionX, 1.2, domainEvent.positionZ);
      this.director.play('explosionFire', { position: center, count: 36, scale: 1.3 });
      this.director.play('rescueSparkle', { position: center, count: 24, scale: 1.6 });
      return;
    }

    if (domainEvent.kind === 'survivor_boarded' || domainEvent.kind === 'survivor_extracted') {
      this.director.play('rescueSparkle', {
        position: new THREE.Vector3(domainEvent.positionX, 1.3, domainEvent.positionZ),
        count: domainEvent.kind === 'survivor_extracted' ? 18 : 12,
        scale: domainEvent.isCaptain ? 1.7 : 1.2,
      });
      return;
    }

    if (domainEvent.kind === 'player_damaged') {
      const vehicle = missionState.vehicle;
      this.director.play('bulletImpact', {
        position: new THREE.Vector3(vehicle.positionX, 1.3, vehicle.positionZ),
        count: 14,
        scale: 1.25,
        colorStart: ['#ff6b4a', '#ffd166'],
      });
    }
  }

  /**
   * 每帧推进全部 GPU 粒子与光束，并在玩家载具高速行驶时生成废土轮胎尾尘。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 帧间隔（秒）。
   * @param {THREE.Camera | null} camera - 当前渲染相机。
   * @returns {void}
   */
  updateEffects(missionState, deltaSeconds, camera) {
    if (missionState.phase === 'playing') {
      const vehicle = missionState.vehicle;
      const currentSpeed = Math.hypot(vehicle.velocityX, vehicle.velocityZ);
      this.dustCooldownSeconds -= deltaSeconds;
      if (currentSpeed > 3.0 && this.dustCooldownSeconds <= 0) {
        this.dustCooldownSeconds = 0.085;
        const backwardX = Math.sin(vehicle.headingRadians) * 1.6;
        const backwardZ = Math.cos(vehicle.headingRadians) * 1.6;
        this.director.play('tireDust', {
          position: new THREE.Vector3(
            vehicle.positionX + backwardX,
            0.22,
            vehicle.positionZ + backwardZ,
          ),
          count: 3,
          scale: 0.9,
        });
      }
    }

    this.director.update(Math.max(0, Math.min(0.05, deltaSeconds)), camera);
  }

  /**
   * 暴露内部统计信息供测试验证。
   * @returns {Record<string, unknown>}
   */
  getDiagnostics() {
    return this.director.getState();
  }
}
