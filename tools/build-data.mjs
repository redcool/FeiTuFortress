/**
 * 数据构建脚本：使用 FTCommonTools/csv-binary-table 将 Excel 数值表（data/*.csv）
 * 编译为紧凑二进制文件（data/bin/*.bin），并生成运行期解码模块（src/generated/*.js）。
 * 原因：本地策划用 Excel 改 CSV，运行期只消费二进制数据，兼顾编辑效率、防篡改体积与零异步加载。
 * 用法：node tools/build-data.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compileCsvToBinary,
  decodeBinaryTable,
  encodeBytesToBase64,
} from '../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';

const projectRootDirectory = fileURLToPath(new URL('../', import.meta.url));
const dataDirectory = path.join(projectRootDirectory, 'data');
const binaryDirectory = path.join(dataDirectory, 'bin');
const generatedDirectory = path.join(projectRootDirectory, 'src', 'generated');

const generatedBanner = '// 本文件由 tools/build-data.mjs 从 data/*.csv 二进制编译产物自动生成，严禁手工修改。\n';

/**
 * 将单个 CSV 编译并写入 data/bin/<name>.bin，同时返回二进制字节数组与 Base64 文本。
 * @param {string} baseName - 不含扩展名的表名。
 * @returns {Promise<{ binaryBytes: Uint8Array, base64Text: string, rowCount: number }>}
 */
async function compileTableToBinaryFile(baseName) {
  const csvPath = path.join(dataDirectory, `${baseName}.csv`);
  const csvText = await readFile(csvPath, 'utf8');
  const binaryBytes = compileCsvToBinary(csvText);
  await writeFile(path.join(binaryDirectory, `${baseName}.bin`), binaryBytes);
  const decodedPreview = decodeBinaryTable(binaryBytes);
  return {
    binaryBytes,
    base64Text: encodeBytesToBase64(binaryBytes),
    rowCount: decodedPreview.rows.length,
  };
}

/**
 * 构建 GameTuning.js（运行期直接解码 tuning.bin 与 explosive_levels.bin）。
 * @returns {Promise<{ version: string, tuningBytes: number, explosiveBytes: number }>}
 */
async function buildGameTuningModule() {
  const tuningCompiled = await compileTableToBinaryFile('tuning');
  const explosiveCompiled = await compileTableToBinaryFile('explosive_levels');

  const decodedTuning = decodeBinaryTable(tuningCompiled.binaryBytes);
  const versionRow = decodedTuning.rows.find(row => row.section === 'meta' && row.key === 'version');
  const version = String(versionRow?.value ?? '0.0.0.0');

  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const TUNING_BINARY_BASE64 = ${JSON.stringify(tuningCompiled.base64Text)};`,
    `export const EXPLOSIVE_LEVELS_BINARY_BASE64 = ${JSON.stringify(explosiveCompiled.base64Text)};`,
    '',
    'function parseScalarEntry(valueType, rawValue) {',
    "  if (valueType === 'int32') return Number.parseInt(rawValue, 10);",
    "  if (valueType === 'float32') return Number.parseFloat(rawValue);",
    "  if (valueType === 'boolean') return rawValue === 'true';",
    '  return rawValue;',
    '}',
    '',
    'function assembleTuningFromBinary() {',
    '  const tuningTable = decodeBinaryTable(decodeBase64ToBytes(TUNING_BINARY_BASE64));',
    '  const explosiveTable = decodeBinaryTable(decodeBase64ToBytes(EXPLOSIVE_LEVELS_BINARY_BASE64));',
    '  const result = {};',
    '  for (const row of tuningTable.rows) {',
    '    const parsedValue = parseScalarEntry(row.valueType, row.value);',
    "    if (row.section === 'meta') {",
    '      result[row.key] = parsedValue;',
    '      continue;',
    '    }',
    "    const segments = String(row.section).split('.');",
    '    let cursor = result;',
    '    for (const segment of segments) {',
    '      if (!cursor[segment]) cursor[segment] = {};',
    '      cursor = cursor[segment];',
    '    }',
    '    cursor[row.key] = parsedValue;',
    '  }',
    '  result.weapons.explosiveLevels = explosiveTable.rows;',
    '  return Object.freeze(result);',
    '}',
    '',
    'export const GAME_TUNING = assembleTuningFromBinary();',
    'export const SIMULATION_RULES = GAME_TUNING.simulation;',
    'export const CAMERA_SETTINGS = GAME_TUNING.camera;',
    'export const AUTO_TARGETING_RULES = GAME_TUNING.autoTargeting;',
    'export const WEAPON_RULES = GAME_TUNING.weapons;',
    'export const RESCUE_RULES = GAME_TUNING.rescue;',
    'export const ENVIRONMENT_RULES = GAME_TUNING.environment;',
    'export const SCORING_RULES = GAME_TUNING.scoring;',
    'export const ROGUELITE_RULES = GAME_TUNING.roguelite;',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'GameTuning.js'), sourceCode, 'utf8');
  return {
    version,
    tuningBytes: tuningCompiled.binaryBytes.byteLength,
    explosiveBytes: explosiveCompiled.binaryBytes.byteLength,
  };
}

/**
 * 构建 VehicleCatalog.js（运行期解码 vehicles.bin）。
 * @returns {Promise<{ count: number, bytes: number }>}
 */
async function buildVehicleCatalogModule() {
  const compiled = await compileTableToBinaryFile('vehicles');

  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const VEHICLES_BINARY_BASE64 = ${JSON.stringify(compiled.base64Text)};`,
    '',
    'function decodeVehicleCatalog() {',
    '  const table = decodeBinaryTable(decodeBase64ToBytes(VEHICLES_BINARY_BASE64));',
    '  return Object.freeze(table.rows.map(row => ({',
    '    id: row.id,',
    '    isDefault: row.isDefault,',
    '    nameZh: row.nameZh,',
    '    roleTagZh: row.roleTagZh,',
    '    descriptionZh: row.descriptionZh,',
    '    maximumHitPoints: row.maximumHitPoints,',
    '    moveSpeed: row.moveSpeed,',
    '    turnSpeedRadians: row.turnSpeedRadians,',
    '    collisionRadius: row.collisionRadius,',
    '    passengerCapacity: row.passengerCapacity,',
    '    machineGunCooldownSeconds: row.machineGunCooldownSeconds,',
    '    machineGunDamage: row.machineGunDamage,',
    '    explosiveCooldownSeconds: row.explosiveCooldownSeconds,',
    '    explosiveBaseDamage: row.explosiveBaseDamage,',
    '    explosiveBaseBlastRadius: row.explosiveBaseBlastRadius,',
    '    chassisColor: row.chassisColor,',
    '    accentColor: row.accentColor,',
    '    unlockMode: row.unlockMode,',
    '    purchaseAlloyCost: row.purchaseAlloyCost,',
    '    rescueAchievementTarget: row.rescueAchievementTarget,',
    '    bioCellCost: row.bioCellCost,',
    '    dimensions: {',
    '      width: row.dimensionWidth,',
    '      height: row.dimensionHeight,',
    '      length: row.dimensionLength,',
    '    },',
    '  })));',
    '}',
    '',
    'export const VEHICLE_CATALOG = decodeVehicleCatalog();',
    'export const DEFAULT_VEHICLE_ID = (VEHICLE_CATALOG.find(item => item.isDefault) ?? VEHICLE_CATALOG[0]).id;',
    '',
    '/**',
    ' * 按载具编号查找载具配置，找不到时回退到默认载具。',
    ' * @param {string} vehicleId - 载具唯一编号。',
    ' * @returns {Record<string, unknown>} 载具配置对象。',
    ' */',
    'export function findVehicleById(vehicleId) {',
    '  return VEHICLE_CATALOG.find(vehicle => vehicle.id === vehicleId) ?? VEHICLE_CATALOG[0];',
    '}',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'VehicleCatalog.js'), sourceCode, 'utf8');
  return { count: compiled.rowCount, bytes: compiled.binaryBytes.byteLength };
}

/**
 * 构建 EnemyCatalog.js（运行期解码 enemies.bin）。
 * @returns {Promise<{ count: number, bytes: number }>}
 */
async function buildEnemyCatalogModule() {
  const compiled = await compileTableToBinaryFile('enemies');

  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const ENEMIES_BINARY_BASE64 = ${JSON.stringify(compiled.base64Text)};`,
    '',
    'function decodeEnemyCatalog() {',
    '  const table = decodeBinaryTable(decodeBase64ToBytes(ENEMIES_BINARY_BASE64));',
    '  const dictionary = {};',
    '  for (const row of table.rows) {',
    '    dictionary[row.id] = row;',
    '  }',
    '  return Object.freeze(dictionary);',
    '}',
    '',
    'export const ENEMY_CATALOG = decodeEnemyCatalog();',
    '',
    '/**',
    ' * 按敌人类型编号查找敌军配置。',
    ' * @param {string} enemyTypeId - 敌人类型编号。',
    ' * @returns {Record<string, unknown>} 敌人配置对象。',
    ' */',
    'export function findEnemyDefinitionById(enemyTypeId) {',
    '  const definition = ENEMY_CATALOG[enemyTypeId];',
    '  if (!definition) {',
    '    throw new RangeError(`未找到敌人配置: ${enemyTypeId}`);',
    '  }',
    '  return definition;',
    '}',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'EnemyCatalog.js'), sourceCode, 'utf8');
  return { count: compiled.rowCount, bytes: compiled.binaryBytes.byteLength };
}

/**
 * 构建 UpgradeCatalog.js（运行期解码 upgrades.bin）。
 * @returns {Promise<{ count: number, bytes: number }>}
 */
async function buildUpgradeCatalogModule() {
  const compiled = await compileTableToBinaryFile('upgrades');

  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const UPGRADES_BINARY_BASE64 = ${JSON.stringify(compiled.base64Text)};`,
    '',
    'function decodeUpgradeCatalog() {',
    '  const table = decodeBinaryTable(decodeBase64ToBytes(UPGRADES_BINARY_BASE64));',
    '  return Object.freeze(table.rows);',
    '}',
    '',
    'export const UPGRADE_CATALOG = decodeUpgradeCatalog();',
    '',
    '/**',
    ' * 按编号查找局内战术强化卡片配置。',
    ' * @param {string} upgradeId - 强化卡片编号。',
    ' * @returns {Record<string, any> | null}',
    ' */',
    'export function findUpgradeById(upgradeId) {',
    '  return UPGRADE_CATALOG.find(item => item.id === upgradeId) ?? null;',
    '}',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'UpgradeCatalog.js'), sourceCode, 'utf8');
  return { count: compiled.rowCount, bytes: compiled.binaryBytes.byteLength };
}

/**
 * 构建 EnergyCoreCatalog.js（运行期解码 energy_cores.bin）。
 * @returns {Promise<{ count: number, bytes: number }>}
 */
async function buildEnergyCoreCatalogModule() {
  const compiled = await compileTableToBinaryFile('energy_cores');
  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const ENERGY_CORES_BINARY_BASE64 = ${JSON.stringify(compiled.base64Text)};`,
    '',
    'function decodeEnergyCoreCatalog() {',
    '  const table = decodeBinaryTable(decodeBase64ToBytes(ENERGY_CORES_BINARY_BASE64));',
    '  return Object.freeze(table.rows);',
    '}',
    '',
    'export const ENERGY_CORE_CATALOG = decodeEnergyCoreCatalog();',
    'export const DEFAULT_ENERGY_CORE_ID = ENERGY_CORE_CATALOG[0].id;',
    '',
    '/**',
    ' * 按编号查找能量核心配置，找不到时回退到初始液体燃料核心。',
    ' * @param {string} coreId - 能量核心编号。',
    ' * @returns {Record<string, any>}',
    ' */',
    'export function findEnergyCoreById(coreId) {',
    '  return ENERGY_CORE_CATALOG.find(item => item.id === coreId) ?? ENERGY_CORE_CATALOG[0];',
    '}',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'EnergyCoreCatalog.js'), sourceCode, 'utf8');
  return { count: compiled.rowCount, bytes: compiled.binaryBytes.byteLength };
}

/**
 * 构建 BaseUpgradeCatalog.js（运行期解码 base_upgrades.bin）。
 * @returns {Promise<{ count: number, bytes: number }>}
 */
async function buildBaseUpgradeCatalogModule() {
  const compiled = await compileTableToBinaryFile('base_upgrades');
  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const BASE_UPGRADES_BINARY_BASE64 = ${JSON.stringify(compiled.base64Text)};`,
    '',
    'function decodeBaseUpgradeCatalog() {',
    '  const table = decodeBinaryTable(decodeBase64ToBytes(BASE_UPGRADES_BINARY_BASE64));',
    '  return Object.freeze(table.rows);',
    '}',
    '',
    'export const BASE_UPGRADE_CATALOG = decodeBaseUpgradeCatalog();',
    '',
    '/**',
    ' * 按编号查找基地养成项目。',
    ' * @param {string} upgradeId - 基地养成项目编号。',
    ' * @returns {Record<string, any> | null}',
    ' */',
    'export function findBaseUpgradeById(upgradeId) {',
    '  return BASE_UPGRADE_CATALOG.find(item => item.id === upgradeId) ?? null;',
    '}',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'BaseUpgradeCatalog.js'), sourceCode, 'utf8');
  return { count: compiled.rowCount, bytes: compiled.binaryBytes.byteLength };
}

/**
 * 构建 ChassisWeaponCatalog.js（运行期解码 chassis_weapons.bin）。
 * @returns {Promise<{ count: number, bytes: number }>}
 */
async function buildChassisWeaponCatalogModule() {
  const compiled = await compileTableToBinaryFile('chassis_weapons');
  const sourceCode = [
    generatedBanner,
    "import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';",
    '',
    `export const CHASSIS_WEAPONS_BINARY_BASE64 = ${JSON.stringify(compiled.base64Text)};`,
    '',
    'function decodeChassisWeaponCatalog() {',
    '  const table = decodeBinaryTable(decodeBase64ToBytes(CHASSIS_WEAPONS_BINARY_BASE64));',
    '  const bySlot = {};',
    '  for (const row of table.rows) {',
    '    bySlot[row.slot] = row;',
    '  }',
    '  return { list: Object.freeze(table.rows), bySlot: Object.freeze(bySlot) };',
    '}',
    '',
    'const DECODED_CHASSIS_WEAPONS = decodeChassisWeaponCatalog();',
    'export const CHASSIS_WEAPON_CATALOG = DECODED_CHASSIS_WEAPONS.list;',
    'export const CHASSIS_WEAPON_BY_SLOT = DECODED_CHASSIS_WEAPONS.bySlot;',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'ChassisWeaponCatalog.js'), sourceCode, 'utf8');
  return { count: compiled.rowCount, bytes: compiled.binaryBytes.byteLength };
}

/**
 * 构建 RoomTemplateCatalog.js（读取 Roguelite 8 房章节模板 room_templates.json）。
 * @returns {Promise<{ chapterCount: number, templateCount: number }>}
 */
async function buildRoomTemplateCatalogModule() {
  const rawTemplates = await readFile(path.join(dataDirectory, 'room_templates.json'), 'utf8');
  const parsed = JSON.parse(rawTemplates);
  const sourceCode = [
    generatedBanner,
    `export const ROGUELITE_CHAPTERS = Object.freeze(${JSON.stringify(parsed.chapters, null, 2)});`,
    `export const ROOM_TEMPLATES = Object.freeze(${JSON.stringify(parsed.templates, null, 2)});`,
    '',
    '/**',
    ' * 按章节索引获取章节主题配置。',
    ' * @param {number} chapterIndex - 章节索引（从 0 开始）。',
    ' * @returns {Record<string, any>}',
    ' */',
    'export function findChapterByIndex(chapterIndex) {',
    '  return ROGUELITE_CHAPTERS[chapterIndex] ?? ROGUELITE_CHAPTERS[0];',
    '}',
    '',
    '/**',
    ' * 按模板编号获取房间空间模板。',
    ' * @param {string} templateId - 模板唯一编号。',
    ' * @returns {Record<string, any>}',
    ' */',
    'export function findRoomTemplateById(templateId) {',
    '  return ROOM_TEMPLATES[templateId] ?? ROOM_TEMPLATES.standard_corridor;',
    '}',
    '',
  ].join('\n');

  await writeFile(path.join(generatedDirectory, 'RoomTemplateCatalog.js'), sourceCode, 'utf8');
  return {
    chapterCount: parsed.chapters.length,
    templateCount: Object.keys(parsed.templates).length,
  };
}

/**
 * 构建 LevelCatalog.js（关卡空间布局仍读取 levels.json）。
 * @returns {Promise<string[]>} 关卡名称列表。
 */
async function buildLevelCatalogModule() {
  const rawLevels = await readFile(path.join(dataDirectory, 'levels.json'), 'utf8');
  const catalog = JSON.parse(rawLevels);
  const sourceCode = [
    generatedBanner,
    `export const LEVEL_CATALOG = Object.freeze(${JSON.stringify(catalog.levels, null, 2)});`,
    'export const LEVEL_COUNT = LEVEL_CATALOG.length;',
    '',
    '/**',
    ' * 按索引获取关卡配置，越界时安全回退至第一关。',
    ' * @param {number} levelIndex - 从 0 开始的关卡索引。',
    ' * @returns {Record<string, unknown>} 关卡配置对象。',
    ' */',
    'export function findLevelByIndex(levelIndex) {',
    '  return LEVEL_CATALOG[levelIndex] ?? LEVEL_CATALOG[0];',
    '}',
    '',
    '/**',
    ' * 按关卡编号获取关卡配置。',
    ' * @param {string} levelId - 关卡唯一编号。',
    ' * @returns {Record<string, unknown>} 关卡配置对象。',
    ' */',
    'export function findLevelById(levelId) {',
    '  return LEVEL_CATALOG.find(level => level.id === levelId) ?? LEVEL_CATALOG[0];',
    '}',
    '',
  ].join('\n');
  await writeFile(path.join(generatedDirectory, 'LevelCatalog.js'), sourceCode, 'utf8');
  return catalog.levels.map(level => level.nameZh);
}

/**
 * 串行编译所有 CSV 数值表至二进制并生成运行时模块。
 * @returns {Promise<void>}
 */
async function executeDataBuild() {
  await mkdir(binaryDirectory, { recursive: true });
  await mkdir(generatedDirectory, { recursive: true });

  const tuningInfo = await buildGameTuningModule();
  const vehicleInfo = await buildVehicleCatalogModule();
  const enemyInfo = await buildEnemyCatalogModule();
  const upgradeInfo = await buildUpgradeCatalogModule();
  const energyCoreInfo = await buildEnergyCoreCatalogModule();
  const baseUpgradeInfo = await buildBaseUpgradeCatalogModule();
  const chassisWeaponInfo = await buildChassisWeaponCatalogModule();
  const roomTemplateInfo = await buildRoomTemplateCatalogModule();
  const levelNames = await buildLevelCatalogModule();

  process.stdout.write(`CSV → 二进制数值表构建完成（版本 ${tuningInfo.version}）\n`);
  process.stdout.write(`- data/bin/tuning.bin：${tuningInfo.tuningBytes} 字节\n`);
  process.stdout.write(`- data/bin/explosive_levels.bin：${tuningInfo.explosiveBytes} 字节\n`);
  process.stdout.write(`- data/bin/vehicles.bin：${vehicleInfo.count} 款载具（${vehicleInfo.bytes} 字节）\n`);
  process.stdout.write(`- data/bin/enemies.bin：${enemyInfo.count} 种敌军（${enemyInfo.bytes} 字节）\n`);
  process.stdout.write(`- data/bin/upgrades.bin：${upgradeInfo.count} 张强化卡（${upgradeInfo.bytes} 字节）\n`);
  process.stdout.write(`- data/bin/energy_cores.bin：${energyCoreInfo.count} 款能量核心（${energyCoreInfo.bytes} 字节）\n`);
  process.stdout.write(`- data/bin/base_upgrades.bin：${baseUpgradeInfo.count} 项基地改造（${baseUpgradeInfo.bytes} 字节）\n`);
  process.stdout.write(`- data/bin/chassis_weapons.bin：${chassisWeaponInfo.count} 类车载槽位（${chassisWeaponInfo.bytes} 字节）\n`);
  process.stdout.write(`- Roguelite 章节模板：${roomTemplateInfo.chapterCount} 大章 / ${roomTemplateInfo.templateCount} 套房间模板\n`);
  process.stdout.write(`- 经典战区关卡：${levelNames.join('、')}\n`);
}

executeDataBuild().catch(error => {
  process.stderr.write(`数据构建失败：${error.message}\n`);
  process.exitCode = 1;
});
