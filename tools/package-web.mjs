/**
 * 离线发布产物打包脚本（供 Tauri 2 / Electron / Capacitor / TapTap H5 共用）。
 * 原因：只提取运行期所需文件到 tmp/dist-web-v<版本>/，剔除策划文档、源码测试与开发脚本；
 *       遵循工程纪律：输出放入 tmp/，同名不覆盖也不物理删除历史构建目录。
 * 用法：node tools/package-web.mjs
 */
import { access, cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsvTable } from '../vendor/FTCommonTools/csv-binary-table/CsvParser.js';

const projectRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const temporaryDirectory = path.join(projectRootDirectory, 'tmp');
const runtimeEntries = ['index.html', 'style.css', 'src', 'vendor'];

/**
 * 从 Excel 数值表 data/tuning.csv 读取当前工程版本号。
 * @returns {Promise<string>} 版本号字符串。
 */
async function readProjectVersion() {
  const tuningCsvText = await readFile(path.join(projectRootDirectory, 'data', 'tuning.csv'), 'utf8');
  const table = parseCsvTable(tuningCsvText);
  const versionRow = table.rows.find(row => row.section === 'meta' && row.key === 'version');
  return String(versionRow?.value || '0.0.0.0');
}

/**
 * 判断路径是否已存在。
 * @param {string} targetPath - 待检测路径。
 * @returns {Promise<boolean>}
 */
async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * 生成不与已有构建冲突的输出目录路径。
 * @param {string} version - 当前版本号。
 * @returns {Promise<string>} 唯一输出目录路径。
 */
async function resolveOutputDirectory(version) {
  const baseDirectory = path.join(temporaryDirectory, `dist-web-v${version}`);
  if (!(await pathExists(baseDirectory))) {
    return baseDirectory;
  }
  const suffix = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return path.join(temporaryDirectory, `dist-web-v${version}-${suffix}`);
}

/**
 * 递归统计输出目录内的文件总数。
 * @param {string} directoryPath - 目标目录。
 * @returns {Promise<number>} 文件数量。
 */
async function countFilesRecursive(directoryPath) {
  const entries = await readdir(directoryPath, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    const fullPath = path.join(directoryPath, entry.name);
    if (entry.isDirectory()) {
      count += await countFilesRecursive(fullPath);
    } else {
      count += 1;
    }
  }
  return count;
}

/**
 * 执行纯净离线 Web 运行目录打包。
 * @returns {Promise<void>}
 */
async function executeWebPackaging() {
  const version = await readProjectVersion();
  await mkdir(temporaryDirectory, { recursive: true });
  const outputDirectory = await resolveOutputDirectory(version);
  await mkdir(outputDirectory, { recursive: true });

  for (const entry of runtimeEntries) {
    const sourcePath = path.join(projectRootDirectory, entry);
    const destinationPath = path.join(outputDirectory, entry);
    await cp(sourcePath, destinationPath, {
      recursive: true,
      filter: candidatePath =>
        !candidatePath.endsWith('.test.mjs') && !candidatePath.endsWith('Readme.md'),
    });
  }

  // 若本地存在转换好的外部 3D 模型（assets/models），自动打入离线发行包。
  const optionalModelsDirectory = path.join(projectRootDirectory, 'assets', 'models');
  if (await pathExists(optionalModelsDirectory)) {
    await cp(optionalModelsDirectory, path.join(outputDirectory, 'assets', 'models'), {
      recursive: true,
    });
  }

  const fileCount = await countFilesRecursive(outputDirectory);
  const manifest = {
    project: 'FeiTuFortress',
    titleZh: '废土要塞',
    version,
    builtAt: new Date().toISOString(),
    runtimeFileCount: fileCount,
    offlineReady: true,
    entry: 'index.html',
  };
  await writeFile(
    path.join(outputDirectory, 'build-manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  process.stdout.write(`离线发布包构建完成（版本 ${version}）\n`);
  process.stdout.write(`- 输出目录：${outputDirectory}\n`);
  process.stdout.write(`- 运行期文件数：${fileCount + 1}\n`);
}

executeWebPackaging().catch(error => {
  process.stderr.write(`离线发布包构建失败：${error.message}\n`);
  process.exitCode = 1;
});
