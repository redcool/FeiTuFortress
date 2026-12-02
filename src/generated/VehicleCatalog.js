// 本文件由 tools/build-data.mjs 从 data/*.csv 二进制编译产物自动生成，严禁手工修改。

import { decodeBase64ToBytes, decodeBinaryTable } from '../../vendor/FTCommonTools/csv-binary-table/BinaryTableCodec.js';

export const VEHICLES_BINARY_BASE64 = "RlRCVAEAFAACAAAAHwAAAAIAAABpZAkAAABpc0RlZmF1bHQGAAAAbmFtZVpoCQAAAHJvbGVUYWdaaA0AAABkZXNjcmlwdGlvblpoEAAAAG1heGltdW1IaXRQb2ludHMJAAAAbW92ZVNwZWVkEAAAAHR1cm5TcGVlZFJhZGlhbnMPAAAAY29sbGlzaW9uUmFkaXVzEQAAAHBhc3NlbmdlckNhcGFjaXR5GQAAAG1hY2hpbmVHdW5Db29sZG93blNlY29uZHMQAAAAbWFjaGluZUd1bkRhbWFnZRgAAABleHBsb3NpdmVDb29sZG93blNlY29uZHMTAAAAZXhwbG9zaXZlQmFzZURhbWFnZRgAAABleHBsb3NpdmVCYXNlQmxhc3RSYWRpdXMMAAAAY2hhc3Npc0NvbG9yCwAAAGFjY2VudENvbG9yDgAAAGRpbWVuc2lvbldpZHRoDwAAAGRpbWVuc2lvbkhlaWdodA8AAABkaW1lbnNpb25MZW5ndGgRAAAAYWdlbmN5X2plZXBfbGlnaHQWAAAANzE5Lei9u+mqkeeqgeWHu+WQieaZrhkAAADpq5jmnLrliqggwrcg6YCf5bCE5pWR5o+0hAAAAOaUueijheWbm+mpseS+puWvn+WQieaZru+8jOmAn+W6puW/q+OAgei9rOWQkeeBtea0u++8jOiHquWKqOacuuaequWwhOmAn+mrmOOAgeegtOeUsuamtOW8ueijheWhq+i+g+W/q++8jOmAguWQiOi1sOS9jeepv+aPkuiQpeaVkeOAggcAAAAjNWQ2ODU2BwAAACNiODMyMmMVAAAAYWdlbmN5X2FybW9yZWRfc2hpZWxkEwAAADcxOS3pk4Hnm77oo4XnlLLovaYZAAAA6YeN6KOF55SyIMK3IOeBq+WKm+WOi+WItoQAAADnhIrmjqXlpI3lkIjpkqLmnb/nmoTlha3ova7ph43lnovnqoHlh7vovabvvIzoo4XnlLLljprph43jgIHkuZjlkZjoiLHlrr3lpKfvvIzph43mnLrmnqrkuI7ph43ngq7ljZXlj5HlqIHlipvmm7TlvLrjgIHoo4XloavlgY/mhaLjgIIHAAAAIzRhNTM1ZQAAAAABAQAAAAQCAAAAAQMAAAABBAAAAAEFAAAAAgYAAAADBwAAAAMIAAAAAwkAAAACCgAAAAMLAAAAAgwAAAADDQAAAAIOAAAAAw8AAAABEAAAAAERAAAAAxIAAAADEwAAAAMUAAAAARUAAAAWAAAAFwAAAGQAAAAAAGhBAAAwQZqZuT8GAAAAKVwPPg4AAAAzM9M/QAAAAM3MjEAYAAAAGQAAAGZmBkAAAKA/mplZQBoAAAAAGwAAABwAAAAdAAAApQAAADMzM0EAAABBAADgPwgAAADsUTg+FQAAADMz8z9UAAAAZmamQB4AAAAZAAAAZmYmQM3MzD9mZoZA";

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
