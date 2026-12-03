// 本文件由 tools/build-data.mjs 从 data/*.csv 二进制编译产物自动生成，严禁手工修改。

import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';

export const VEHICLES_BINARY_BASE64 = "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";

function decodeVehicleCatalog() {
  const table = decodeBinaryTable(decodeBase64ToBytes(VEHICLES_BINARY_BASE64));
  return Object.freeze(table.rows.map(row => ({
    id: row.id,
    isDefault: row.isDefault,
    nameZh: row.nameZh,
    roleTagZh: row.roleTagZh,
    descriptionZh: row.descriptionZh,
    maximumHitPoints: row.maximumHitPoints,
    moveSpeed: row.moveSpeed,
    turnSpeedRadians: row.turnSpeedRadians,
    collisionRadius: row.collisionRadius,
    passengerCapacity: row.passengerCapacity,
    machineGunCooldownSeconds: row.machineGunCooldownSeconds,
    machineGunDamage: row.machineGunDamage,
    explosiveCooldownSeconds: row.explosiveCooldownSeconds,
    explosiveBaseDamage: row.explosiveBaseDamage,
    explosiveBaseBlastRadius: row.explosiveBaseBlastRadius,
    chassisColor: row.chassisColor,
    accentColor: row.accentColor,
    unlockMode: row.unlockMode,
    purchaseAlloyCost: row.purchaseAlloyCost,
    rescueAchievementTarget: row.rescueAchievementTarget,
    dimensions: {
      width: row.dimensionWidth,
      height: row.dimensionHeight,
      length: row.dimensionLength,
    },
  })));
}

export const VEHICLE_CATALOG = decodeVehicleCatalog();
export const DEFAULT_VEHICLE_ID = (VEHICLE_CATALOG.find(item => item.isDefault) ?? VEHICLE_CATALOG[0]).id;

/**
 * 按载具编号查找载具配置，找不到时回退到默认载具。
 * @param {string} vehicleId - 载具唯一编号。
 * @returns {Record<string, unknown>} 载具配置对象。
 */
export function findVehicleById(vehicleId) {
  return VEHICLE_CATALOG.find(vehicle => vehicle.id === vehicleId) ?? VEHICLE_CATALOG[0];
}
