/**
 * 外部 3D 模型库（基于 Three.js GLTFLoader，支持本地商业 GLB 与程序化兜底无缝切换）。
 * 原因：公开代码仓库不包含已购商业 GLB；本地存在 assets/models/*.glb 时自动加载高精低模，
 *       缺失或在 Node 无头测试环境中则静默回退至程序化模型，保证工程在任何环境下 100% 可玩。
 */
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { fitToHeight, groundObject } from '../../vendor/VisualKit.js';

const OPTIONAL_MODEL_ENTRIES = [
  { key: 'agency_jeep_light', path: './assets/models/agency_jeep_light.glb', targetHeight: 2.0 },
  { key: 'agency_armored_shield', path: './assets/models/agency_armored_shield.glb', targetHeight: 2.55 },
  { key: 'rescue_chopper', path: './assets/models/rescue_chopper.glb', targetHeight: 3.1 },
  { key: 'extraction_pad', path: './assets/models/extraction_pad.glb', targetHeight: 0.45 },
  { key: 'enemy_turret', path: './assets/models/enemy_turret.glb', targetHeight: 2.35 },
  { key: 'enemy_fortress_turret', path: './assets/models/enemy_fortress_turret.glb', targetHeight: 3.1 },
  { key: 'enemy_hound', path: './assets/models/enemy_hound.glb', targetHeight: 1.45 },
  { key: 'enemy_gunner', path: './assets/models/enemy_gunner.glb', targetHeight: 1.95 },
  { key: 'enemy_radar_spider', path: './assets/models/enemy_radar_spider.glb', targetHeight: 2.3 },
  { key: 'enemy_boss', path: './assets/models/enemy_boss.glb', targetHeight: 3.8 },
  { key: 'prison_camp', path: './assets/models/prison_camp.glb', targetHeight: 3.0 },
  { key: 'explosive_barrel', path: './assets/models/explosive_barrel.glb', targetHeight: 1.55 },
  { key: 'obstacle_barricade', path: './assets/models/obstacle_barricade.glb', targetHeight: 2.2 },
  { key: 'obstacle_bunker', path: './assets/models/obstacle_bunker.glb', targetHeight: 2.8 },
];

export class ExternalModelLibrary {
  /**
   * 创建外部模型缓存库。
   */
  constructor() {
    /** @type {Map<string, import('../../vendor/three.module.min.js').Object3D>} */
    this.loadedTemplates = new Map();
    this.loader = new GLTFLoader();
  }

  /**
   * 并发尝试加载本地可选 GLB 模型；缺失文件静默跳过，不阻塞游戏启动。
   * @returns {Promise<number>} 成功加载的外部模型数量。
   */
  async preloadOptionalModels() {
    if (typeof globalThis.fetch !== 'function' || typeof globalThis.document === 'undefined') {
      return 0;
    }

    const loadTasks = OPTIONAL_MODEL_ENTRIES.map(entry => this.loadSingleModel(entry));
    const results = await Promise.all(loadTasks);
    return results.filter(Boolean).length;
  }

  /**
   * 克隆一个已缓存的外部模型实例；若本地无该模型则返回 null 交由程序化几何体兜底。
   * @param {string} modelKey - 模型键名。
   * @param {number} [scaleMultiplier] - 可选等比缩放系数。
   * @returns {import('../../vendor/three.module.min.js').Object3D | null}
   */
  cloneModel(modelKey, scaleMultiplier = 1.0) {
    const template = this.loadedTemplates.get(modelKey);
    if (!template) {
      return null;
    }
    const instance = template.clone(true);
    if (Math.abs(scaleMultiplier - 1.0) > 0.001) {
      instance.scale.multiplyScalar(scaleMultiplier);
    }
    return instance;
  }

  /**
   * 加载并归一化单个 GLB 模型尺寸与贴地基准。
   * @param {{ key: string, path: string, targetHeight: number }} entry - 模型清单条目。
   * @returns {Promise<boolean>} 是否加载成功。
   */
  async loadSingleModel(entry) {
    try {
      const gltf = await this.loader.loadAsync(entry.path);
      const modelRoot = gltf.scene;
      modelRoot.traverse(child => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      fitToHeight(modelRoot, entry.targetHeight);
      groundObject(modelRoot);
      this.loadedTemplates.set(entry.key, modelRoot);
      return true;
    } catch {
      return false;
    }
  }
}
