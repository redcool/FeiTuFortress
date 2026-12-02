/**
 * 本地战绩持久化模块。
 * 原因：保存玩家最高战功积分与已解放战区清单，在无浏览器 localStorage 的 Node 测试环境中自动降级为内存存储。
 */
const STORAGE_KEY = 'feitu_fortress_progress_v1';

export class ProgressStorage {
  /**
   * 加载历史战绩或初始化默认档案。
   */
  constructor() {
    this.progress = this.loadFromStorage();
  }

  /**
   * 读取当前最高积分与已解放战区集合快照。
   * @returns {{ bestScore: number, clearedLevelIds: string[] }}
   */
  getSnapshot() {
    return {
      bestScore: this.progress.bestScore,
      clearedLevelIds: this.progress.clearedLevelIds.slice(),
    };
  }

  /**
   * 记录一局结束后的战绩并在刷新纪录或新解放战区时落盘。
   * @param {{ score: number, levelId: string, victory: boolean }} summary - 单局结算摘要。
   * @returns {{ bestScore: number, clearedLevelIds: string[] }} 更新后的档案快照。
   */
  recordMissionResult(summary) {
    let changed = false;
    if (Number.isFinite(summary.score) && summary.score > this.progress.bestScore) {
      this.progress.bestScore = Math.floor(summary.score);
      changed = true;
    }
    if (
      summary.victory &&
      summary.levelId &&
      !this.progress.clearedLevelIds.includes(summary.levelId)
    ) {
      this.progress.clearedLevelIds.push(summary.levelId);
      changed = true;
    }
    if (changed) {
      this.saveToStorage();
    }
    return this.getSnapshot();
  }

  /**
   * 从浏览器 localStorage 安全反序列化档案。
   * @returns {{ bestScore: number, clearedLevelIds: string[] }}
   */
  loadFromStorage() {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (!raw) {
        return { bestScore: 0, clearedLevelIds: [] };
      }
      const parsed = JSON.parse(raw);
      return {
        bestScore: Math.max(0, Number(parsed.bestScore) || 0),
        clearedLevelIds: Array.isArray(parsed.clearedLevelIds)
          ? parsed.clearedLevelIds.map(String)
          : [],
      };
    } catch {
      return { bestScore: 0, clearedLevelIds: [] };
    }
  }

  /**
   * 将当前档案安全写入 localStorage。
   * @returns {void}
   */
  saveToStorage() {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // 无痕模式或存储配额受限时静默保留内存档案，不阻断游戏流程。
    }
  }
}
