/**
 * 同步通用模块库脚本：调用相对路径 ../FTCommonTools/module-sync/ModuleSynchronizer.js
 * 将全部运行期通用模块单向同步至本工程 vendor/FTCommonTools/。
 * 原因：遵循废土宇宙相对路径约定，不硬编码盘符；游戏运行期只服务自身目录，不跨项目直接 import。
 * 用法：node tools/sync-common-tools.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncCommonToolsToProject } from '../../FTCommonTools/module-sync/ModuleSynchronizer.js';

const projectRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const commonToolsSourceDirectory = path.resolve(projectRootDirectory, '..', 'FTCommonTools');

/**
 * 执行 FTCommonTools 全量运行期模块同步。
 * @returns {Promise<void>}
 */
async function executeSyncCommonTools() {
  const result = await syncCommonToolsToProject({
    sourceRootDirectory: commonToolsSourceDirectory,
    targetProjectRoot: projectRootDirectory,
  });
  process.stdout.write(
    `FTCommonTools 同步完成（共 ${result.syncedModules.length} 个运行期模块）：${result.syncedModules.join(', ')}\n`,
  );
}

executeSyncCommonTools().catch(error => {
  process.stderr.write(`同步 FTCommonTools 失败：${error.message}\n`);
  process.exitCode = 1;
});
