/**
 * 同步通用模块库脚本：将 h:\aiworks\openGamePrj\FTCommonTools 单向同步到本工程 vendor/FTCommonTools。
 * 原因：遵循 FTCommonTools 规范，游戏运行期只服务自身目录，不跨项目直接 import。
 * 用法：node tools/sync-common-tools.mjs
 */
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const sourceRootDirectory = path.resolve(projectRootDirectory, '..', 'FTCommonTools');
const targetRootDirectory = path.join(projectRootDirectory, 'vendor', 'FTCommonTools');

const moduleDirectories = [
  'responsive-viewport',
  'floating-joystick',
  'structured-logger',
  'procedural-audio',
  'csv-binary-table',
];

/**
 * 复制全部通用模块运行时文件至工程 vendor/FTCommonTools。
 * @returns {Promise<void>}
 */
async function executeSyncCommonTools() {
  await mkdir(targetRootDirectory, { recursive: true });
  await cp(path.join(sourceRootDirectory, 'LICENSE'), path.join(targetRootDirectory, 'LICENSE'), {
    force: true,
  });

  for (const moduleName of moduleDirectories) {
    const sourceModuleDirectory = path.join(sourceRootDirectory, moduleName);
    const targetModuleDirectory = path.join(targetRootDirectory, moduleName);
    await mkdir(targetModuleDirectory, { recursive: true });
    await cp(sourceModuleDirectory, targetModuleDirectory, {
      recursive: true,
      force: true,
      filter: sourcePath => !sourcePath.endsWith('.test.mjs') && !sourcePath.endsWith('Readme.md'),
    });
    process.stdout.write(`已同步通用模块：${moduleName}\n`);
  }
}

executeSyncCommonTools().catch(error => {
  process.stderr.write(`同步 FTCommonTools 失败：${error.message}\n`);
  process.exitCode = 1;
});
