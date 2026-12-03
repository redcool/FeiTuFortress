/**
 * Roguelite 战局断点续打存档模块。
 * 原因：每次开车驶入新房间后自动保存当前章节、房号、战车耐久/装甲板与已获得构筑，
 *       手机端切后台或浏览器刷新后可一键无缝续打，无浏览器环境自动降级为内存存储。
 */
const CHECKPOINT_STORAGE_KEY = 'feitu_fortress_run_checkpoint_v1';

export class RunCheckpointStorage {
  /**
   * 初始化断点存档器。
   * @param {{ ignoreStorage?: boolean }} [options] - 初始化选项。
   */
  constructor(options = {}) {
    this.ignoreStorage = Boolean(options.ignoreStorage);
    this.memoryCheckpoint = null;
  }

  /**
   * 写入最新房间入口断点快照。
   * @param {Record<string, any>} checkpointData - 断点快照数据。
   * @returns {void}
   */
  saveCheckpoint(checkpointData) {
    this.memoryCheckpoint = JSON.parse(JSON.stringify(checkpointData));
    if (this.ignoreStorage) {
      return;
    }
    try {
      globalThis.localStorage?.setItem(
        CHECKPOINT_STORAGE_KEY,
        JSON.stringify(this.memoryCheckpoint),
      );
    } catch {
      // 无痕模式或存储受限时静默保留内存断点。
    }
  }

  /**
   * 读取已保存的断点快照（无有效断点时返回 null）。
   * @returns {Record<string, any> | null}
   */
  loadCheckpoint() {
    if (this.memoryCheckpoint) {
      return JSON.parse(JSON.stringify(this.memoryCheckpoint));
    }
    if (this.ignoreStorage) {
      return null;
    }
    try {
      const raw = globalThis.localStorage?.getItem(CHECKPOINT_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.runState || !parsed.carryOverVehicle) {
        return null;
      }
      this.memoryCheckpoint = parsed;
      return JSON.parse(JSON.stringify(parsed));
    } catch {
      return null;
    }
  }

  /**
   * 清空当前断点（单局胜利凯旋或战败结算回基地时调用）。
   * @returns {void}
   */
  clearCheckpoint() {
    this.memoryCheckpoint = null;
    if (this.ignoreStorage) {
      return;
    }
    try {
      globalThis.localStorage?.removeItem(CHECKPOINT_STORAGE_KEY);
    } catch {
      // 忽略存储清理异常。
    }
  }
}
