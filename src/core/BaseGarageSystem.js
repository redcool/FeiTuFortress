/**
 * 719 地下基地养成与战车能源负载系统。
 * 原因：统一管理双货币（合金 + 自适应能量核心燃料）、基地三线改装（武器/装备/动力）、
 *       能量核心四阶科技树、大炮/近战互斥槽、导弹托管开关以及《重装机兵》式核心总负重换算。
 */
import { BASE_UPGRADE_CATALOG, findBaseUpgradeById } from '../generated/BaseUpgradeCatalog.js';
import { CHASSIS_WEAPON_BY_SLOT } from '../generated/ChassisWeaponCatalog.js';
import {
  DEFAULT_ENERGY_CORE_ID,
  ENERGY_CORE_CATALOG,
  findEnergyCoreById,
} from '../generated/EnergyCoreCatalog.js';
import { ROGUELITE_RULES } from '../generated/GameTuning.js';
import { VEHICLE_CATALOG, findVehicleById } from '../generated/VehicleCatalog.js';

const GARAGE_STORAGE_KEY = 'feitu_fortress_garage_v1';

export class BaseGarageSystem {
  /**
   * 初始化 719 基地档案（无浏览器存储环境自动使用内存档案）。
   * @param {{ ignoreStorage?: boolean }} [options] - 初始化选项。
   */
  constructor(options = {}) {
    this.ignoreStorage = Boolean(options.ignoreStorage);
    this.profile = this.loadProfile();
  }

  /**
   * 构造默认初始基地档案（预置少量合金与固态燃料便于开局体验改装）。
   * @returns {Record<string, any>}
   */
  createDefaultProfile() {
    return {
      alloy: 120,
      coreFuels: {
        solid_fuel_block: 10,
      },
      equippedCoreId: DEFAULT_ENERGY_CORE_ID,
      unlockedCoreIds: [DEFAULT_ENERGY_CORE_ID],
      coreLevels: {
        [DEFAULT_ENERGY_CORE_ID]: 1,
      },
      baseUpgradeLevels: {},
      primaryHeavySlot: 'cannon',
      missileAutoFire: false,
      ownedVehicleIds: ['agency_jeep_light', 'agency_armored_shield'],
      discoveredWreckVehicleIds: [],
      rentedVehicleId: null,
      bioCells: 0,
      totalRescuedSurvivors: 0,
      chaptersCleared: 0,
    };
  }

  /**
   * 读取基地档案只读快照。
   * @returns {Record<string, any>}
   */
  getSnapshot() {
    const equippedCore = findEnergyCoreById(this.profile.equippedCoreId);
    const coreLevel = this.profile.coreLevels[equippedCore.id] ?? 1;
    const currentFuelCount = this.profile.coreFuels[equippedCore.fuelId] ?? 0;
    const bonuses = this.computeBaseBonuses();
    const loadPreview = this.computeLoadSummary({
      primaryHeavySlot: this.profile.primaryHeavySlot,
      armorPlates: ROGUELITE_RULES.defaultArmorPlates + bonuses.startingArmorPlatesBonus,
      carriedSurvivorCount: 0,
    });
    return {
      alloy: this.profile.alloy,
      coreFuels: { ...this.profile.coreFuels },
      equippedCore,
      coreLevel,
      currentFuelCount,
      unlockedCoreIds: this.profile.unlockedCoreIds.slice(),
      coreLevels: { ...this.profile.coreLevels },
      baseUpgradeLevels: { ...this.profile.baseUpgradeLevels },
      primaryHeavySlot: this.profile.primaryHeavySlot,
      missileAutoFire: this.profile.missileAutoFire,
      ownedVehicleIds: this.profile.ownedVehicleIds.slice(),
      discoveredWreckVehicleIds: (this.profile.discoveredWreckVehicleIds ?? []).slice(),
      rentedVehicleId: this.profile.rentedVehicleId,
      bioCells: this.profile.bioCells ?? 0,
      totalRescuedSurvivors: this.profile.totalRescuedSurvivors,
      chaptersCleared: this.profile.chaptersCleared,
      bonuses,
      loadPreview,
    };
  }

  /**
   * 切换主重装槽位：大炮槽（cannon）与近战冲撞槽（melee）互斥。
   * @param {'cannon' | 'melee'} slotMode - 目标槽位模式。
   * @returns {'cannon' | 'melee'} 切换后的槽位模式。
   */
  setPrimaryHeavySlot(slotMode) {
    this.profile.primaryHeavySlot = slotMode === 'melee' ? 'melee' : 'cannon';
    this.saveProfile();
    return this.profile.primaryHeavySlot;
  }

  /**
   * 切换追踪导弹槽自动托管/手动大招模式。
   * @param {boolean} enabled - 是否启用自动托管。
   * @returns {boolean} 切换后的状态。
   */
  setMissileAutoFire(enabled) {
    this.profile.missileAutoFire = Boolean(enabled);
    this.saveProfile();
    return this.profile.missileAutoFire;
  }

  /**
   * 计算基地升级项的下一级合金花费。
   * @param {string} upgradeId - 基地升级项编号。
   * @returns {{ canUpgrade: boolean, currentLevel: number, nextCostAlloy: number, definition: Record<string, any> | null }}
   */
  getBaseUpgradeStatus(upgradeId) {
    const definition = findBaseUpgradeById(upgradeId);
    if (!definition) {
      return { canUpgrade: false, currentLevel: 0, nextCostAlloy: 0, definition: null };
    }
    const currentLevel = this.profile.baseUpgradeLevels[upgradeId] ?? 0;
    const nextCostAlloy = definition.baseAlloyCost + currentLevel * definition.costStepAlloy;
    const canUpgrade = currentLevel < definition.maxLevel && this.profile.alloy >= nextCostAlloy;
    return { canUpgrade, currentLevel, nextCostAlloy, definition };
  }

  /**
   * 消耗合金升级基地三线改造项（武器 / 装备 / 动力）。
   * @param {string} upgradeId - 基地升级项编号。
   * @returns {{ upgraded: boolean, newLevel: number, reason: string }}
   */
  upgradeBaseItem(upgradeId) {
    const status = this.getBaseUpgradeStatus(upgradeId);
    if (!status.definition) {
      return { upgraded: false, newLevel: 0, reason: '未找到该改造项' };
    }
    if (status.currentLevel >= status.definition.maxLevel) {
      return { upgraded: false, newLevel: status.currentLevel, reason: '已达最高等级' };
    }
    if (this.profile.alloy < status.nextCostAlloy) {
      return { upgraded: false, newLevel: status.currentLevel, reason: '合金不足' };
    }
    this.profile.alloy -= status.nextCostAlloy;
    const newLevel = status.currentLevel + 1;
    this.profile.baseUpgradeLevels[upgradeId] = newLevel;
    this.saveProfile();
    return { upgraded: true, newLevel, reason: '改装成功' };
  }

  /**
   * 解锁或切换装备能量核心（四阶科技树）。
   * @param {string} coreId - 目标能量核心编号。
   * @returns {{ success: boolean, equippedCoreId: string, reason: string }}
   */
  unlockOrEquipEnergyCore(coreId) {
    const core = findEnergyCoreById(coreId);
    if (!core || core.id !== coreId) {
      return { success: false, equippedCoreId: this.profile.equippedCoreId, reason: '未知能量核心' };
    }
    const unlocked = this.profile.unlockedCoreIds.includes(coreId);
    if (!unlocked) {
      if (this.profile.alloy < core.unlockAlloyCost) {
        return {
          success: false,
          equippedCoreId: this.profile.equippedCoreId,
          reason: `合金不足（需 ${core.unlockAlloyCost}）`,
        };
      }
      this.profile.alloy -= core.unlockAlloyCost;
      this.profile.unlockedCoreIds.push(coreId);
      this.profile.coreLevels[coreId] = 1;
    }
    this.profile.equippedCoreId = coreId;
    this.saveProfile();
    return { success: true, equippedCoreId: coreId, reason: unlocked ? '已切换核心' : '已解锁并装配' };
  }

  /**
   * 计算当前装配能量核心的下一级升级成本。
   * @returns {{ core: Record<string, any>, currentLevel: number, nextAlloyCost: number, nextFuelCost: number, canUpgrade: boolean }}
   */
  getEquippedCoreUpgradeStatus() {
    const core = findEnergyCoreById(this.profile.equippedCoreId);
    const currentLevel = this.profile.coreLevels[core.id] ?? 1;
    const nextAlloyCost = Math.round(core.upgradeAlloyBase * (1 + (currentLevel - 1) * 0.45));
    const nextFuelCost = Math.round(core.upgradeFuelBase * (1 + (currentLevel - 1) * 0.4));
    const currentFuel = this.profile.coreFuels[core.fuelId] ?? 0;
    const canUpgrade =
      currentLevel < core.maxLevel &&
      this.profile.alloy >= nextAlloyCost &&
      currentFuel >= nextFuelCost;
    return { core, currentLevel, nextAlloyCost, nextFuelCost, canUpgrade };
  }

  /**
   * 消耗合金与当前核心对应的自适应燃料升级能量核心等级。
   * @returns {{ upgraded: boolean, newLevel: number, reason: string }}
   */
  upgradeEquippedEnergyCore() {
    const status = this.getEquippedCoreUpgradeStatus();
    if (status.currentLevel >= status.core.maxLevel) {
      return { upgraded: false, newLevel: status.currentLevel, reason: '核心已达最高等级' };
    }
    if (this.profile.alloy < status.nextAlloyCost) {
      return { upgraded: false, newLevel: status.currentLevel, reason: '合金不足' };
    }
    const ownedFuel = this.profile.coreFuels[status.core.fuelId] ?? 0;
    if (ownedFuel < status.nextFuelCost) {
      return {
        upgraded: false,
        newLevel: status.currentLevel,
        reason: `${status.core.fuelNameZh}不足`,
      };
    }
    this.profile.alloy -= status.nextAlloyCost;
    this.profile.coreFuels[status.core.fuelId] = ownedFuel - status.nextFuelCost;
    const newLevel = status.currentLevel + 1;
    this.profile.coreLevels[status.core.id] = newLevel;
    this.saveProfile();
    return { upgraded: true, newLevel, reason: '能量核心升级完成' };
  }

  /**
   * 汇总基地三线养成及当前能量核心特性带来的综合属性加成。
   * @returns {Record<string, number>}
   */
  computeBaseBonuses() {
    const bonuses = {
      machineGunDamageBonus: 0,
      heavyCooldownReduction: 0,
      explosiveDamageBonus: 0,
      startingArmorPlatesBonus: 0,
      emergencyReviveCharges: 0,
      rescueEfficiencyBonus: 0,
      moveSpeedBonus: 0,
      meleeRamBonus: 0,
      turboDurationBonus: 0,
      coreFuelDropMultiplier: 1.0,
      roomArmorRegen: 0,
      coreOverchargeDamageBonus: 0,
    };

    for (const upgrade of BASE_UPGRADE_CATALOG) {
      const level = this.profile.baseUpgradeLevels[upgrade.id] ?? 0;
      if (level > 0 && upgrade.effectKey in bonuses) {
        bonuses[upgrade.effectKey] += upgrade.effectPerLevel * level;
      }
    }

    const coreId = this.profile.equippedCoreId;
    if (coreId === 'thorium_fission_core') {
      bonuses.coreOverchargeDamageBonus += 0.12;
    } else if (coreId === 'uranium_fast_breeder') {
      bonuses.coreFuelDropMultiplier += 0.2;
    } else if (coreId === 'plutonium_mox_core') {
      bonuses.explosiveDamageBonus += 0.1;
      bonuses.meleeRamBonus += 0.1;
    } else if (coreId === 'helium3_fusion_core') {
      bonuses.roomArmorRegen += 15;
    }
    return bonuses;
  }

  /**
   * 按《重装机兵》一体化负载模型计算当前总负重、核心额定载重及速度倍率。
   * @param {{ primaryHeavySlot: 'cannon' | 'melee', armorPlates: number, carriedSurvivorCount: number }} loadInput - 负载采样参数。
   * @returns {{ usedTons: number, capacityTons: number, loadRatio: number, speedMultiplier: number, overloaded: boolean, equippedCore: Record<string, any>, coreLevel: number }}
   */
  computeLoadSummary(loadInput) {
    const equippedCore = findEnergyCoreById(this.profile.equippedCoreId);
    const coreLevel = this.profile.coreLevels[equippedCore.id] ?? 1;
    const capacityTons =
      equippedCore.baseLoadTons + (coreLevel - 1) * equippedCore.loadPerLevelTons;

    const heavyWeapon =
      loadInput.primaryHeavySlot === 'melee'
        ? CHASSIS_WEAPON_BY_SLOT.melee
        : CHASSIS_WEAPON_BY_SLOT.cannon;
    const machineGunWeight = CHASSIS_WEAPON_BY_SLOT.machine_gun?.weightTons ?? 1.8;
    const missileWeight = CHASSIS_WEAPON_BY_SLOT.missile?.weightTons ?? 2.4;
    const armorWeight = (Math.max(0, loadInput.armorPlates) / 25) * ROGUELITE_RULES.armorPlateWeightPer25;
    const survivorWeight =
      Math.max(0, loadInput.carriedSurvivorCount) * ROGUELITE_RULES.survivorWeightTons;

    const usedTons = Number(
      (
        (heavyWeapon?.weightTons ?? 3.0) +
        machineGunWeight +
        missileWeight +
        armorWeight +
        survivorWeight
      ).toFixed(2),
    );
    const loadRatio = capacityTons > 0 ? usedTons / capacityTons : 1.0;
    const overloaded = loadRatio > 1.0;

    // 负载余量越大速度越轻快；一旦满载或超载明显变沉，直观体现能量核心动力价值。
    let loadSpeedFactor = 1.0;
    if (loadRatio <= 0.65) {
      loadSpeedFactor = 1.08;
    } else if (loadRatio <= 0.9) {
      loadSpeedFactor = 1.0;
    } else if (loadRatio <= 1.0) {
      loadSpeedFactor = 0.92;
    } else {
      loadSpeedFactor = Math.max(0.68, 0.9 - (loadRatio - 1.0) * 0.45);
    }

    const bonuses = this.computeBaseBonuses();
    const speedMultiplier = Number(
      (equippedCore.baseSpeedScale * loadSpeedFactor * (1 + bonuses.moveSpeedBonus)).toFixed(3),
    );

    return {
      usedTons,
      capacityTons: Number(capacityTons.toFixed(1)),
      loadRatio: Number(loadRatio.toFixed(2)),
      speedMultiplier,
      overloaded,
      equippedCore,
      coreLevel,
    };
  }

  /**
   * 结算单局带回基地的合金、自适应能量核心燃料与累计营救成就。
   * @param {{ alloyEarned: number, fuelEarned: number, rescuedCount: number, chapterCleared: boolean }} runRewards - 结算收益。
   * @returns {{ netAlloy: number, rentalTaxAlloy: number, fuelNameZh: string, fuelEarned: number }}
   */
  commitRunRewards(runRewards) {
    const equippedCore = findEnergyCoreById(this.profile.equippedCoreId);
    const grossAlloy = Math.max(0, Math.floor(runRewards.alloyEarned ?? 0));
    const rentalTaxAlloy = this.profile.rentedVehicleId
      ? Math.floor(grossAlloy * ROGUELITE_RULES.rentalAlloyTaxRate)
      : 0;
    const netAlloy = Math.max(0, grossAlloy - rentalTaxAlloy);
    const fuelEarned = Math.max(0, Math.floor(runRewards.fuelEarned ?? 0));
    const bioCellsEarned = Math.max(0, Math.floor(runRewards.bioCellsEarned ?? 0));
    const capturedWreckIds = Array.isArray(runRewards.capturedWreckIds)
      ? runRewards.capturedWreckIds
      : [];

    this.profile.alloy += netAlloy;
    this.profile.coreFuels[equippedCore.fuelId] =
      (this.profile.coreFuels[equippedCore.fuelId] ?? 0) + fuelEarned;
    this.profile.bioCells = (this.profile.bioCells ?? 0) + bioCellsEarned;
    this.profile.discoveredWreckVehicleIds = this.profile.discoveredWreckVehicleIds ?? [];
    for (const wreckId of capturedWreckIds) {
      if (
        !this.profile.ownedVehicleIds.includes(wreckId) &&
        !this.profile.discoveredWreckVehicleIds.includes(wreckId)
      ) {
        this.profile.discoveredWreckVehicleIds.push(wreckId);
      }
    }
    this.profile.totalRescuedSurvivors += Math.max(0, Math.floor(runRewards.rescuedCount ?? 0));
    if (runRewards.chapterCleared) {
      this.profile.chaptersCleared += 1;
    }
    const newlyUnlockedVehicles = this.evaluateRescueAchievementUnlocks();
    this.saveProfile();

    return {
      netAlloy,
      rentalTaxAlloy,
      fuelNameZh: equippedCore.fuelNameZh,
      fuelEarned,
      bioCellsEarned,
      capturedWreckIds,
      newlyUnlockedVehicles,
    };
  }

  /**
   * 检查累计营救幸存者成就是否解锁新战车底盘。
   * @returns {string[]} 本次新解锁的载具中文名称列表。
   */
  evaluateRescueAchievementUnlocks() {
    /** @type {string[]} */
    const unlockedNames = [];
    for (const vehicle of VEHICLE_CATALOG) {
      if (
        vehicle.unlockMode === 'unlockable' &&
        vehicle.rescueAchievementTarget > 0 &&
        this.profile.totalRescuedSurvivors >= vehicle.rescueAchievementTarget &&
        !this.profile.ownedVehicleIds.includes(vehicle.id)
      ) {
        this.profile.ownedVehicleIds.push(vehicle.id);
        if (this.profile.rentedVehicleId === vehicle.id) {
          this.profile.rentedVehicleId = null;
        }
        unlockedNames.push(vehicle.nameZh);
      }
    }
    return unlockedNames;
  }

  /**
   * 判断指定载具是否已永久拥有。
   * @param {string} vehicleId - 载具编号。
   * @returns {boolean}
   */
  isVehicleOwned(vehicleId) {
    return this.profile.ownedVehicleIds.includes(vehicleId);
  }

  /**
   * 消耗合金永久购买未解锁的 719 战车底盘。
   * @param {string} vehicleId - 目标载具编号。
   * @returns {{ purchased: boolean, reason: string }}
   */
  purchaseVehicle(vehicleId) {
    const vehicle = findVehicleById(vehicleId);
    if (!vehicle || vehicle.id !== vehicleId) {
      return { purchased: false, reason: '未知载具底盘' };
    }
    if (this.isVehicleOwned(vehicleId)) {
      return { purchased: false, reason: '该战车已在车库中' };
    }
    const cost = vehicle.purchaseAlloyCost ?? 0;
    if (this.profile.alloy < cost) {
      return { purchased: false, reason: `合金不足（需 ${cost} 合金）` };
    }
    this.profile.alloy -= cost;
    this.profile.ownedVehicleIds.push(vehicleId);
    if (this.profile.rentedVehicleId === vehicleId) {
      this.profile.rentedVehicleId = null;
    }
    this.saveProfile();
    return { purchased: true, reason: `已永久购入【${vehicle.nameZh}】` };
  }

  /**
   * 零门槛租用未拥有的高阶战车（单局结算按税率扣除 35% 合金税）。
   * @param {string} vehicleId - 目标载具编号。
   * @returns {{ rented: boolean, vehicleId: string }}
   */
  rentVehicleForNextRun(vehicleId) {
    if (this.isVehicleOwned(vehicleId)) {
      this.profile.rentedVehicleId = null;
      this.saveProfile();
      return { rented: false, vehicleId };
    }
    this.profile.rentedVehicleId = vehicleId;
    this.saveProfile();
    return { rented: true, vehicleId };
  }

  /**
   * 消耗合金修复从精英房缴获拖回的残破战车并永久入库。
   * @param {string} vehicleId - 目标残破战车编号。
   * @returns {{ repaired: boolean, reason: string }}
   */
  repairWreckedVehicle(vehicleId) {
    const vehicle = findVehicleById(vehicleId);
    if (!vehicle || vehicle.id !== vehicleId || vehicle.unlockMode !== 'wreck_salvage') {
      return { repaired: false, reason: '非残破缴获型载具' };
    }
    if (this.isVehicleOwned(vehicleId)) {
      return { repaired: false, reason: '该战车已修复入库' };
    }
    const discovered = (this.profile.discoveredWreckVehicleIds ?? []).includes(vehicleId);
    if (!discovered) {
      return { repaired: false, reason: '请先在精英赏金防线击破强敌缴获残车' };
    }
    const cost = vehicle.purchaseAlloyCost ?? 260;
    if (this.profile.alloy < cost) {
      return { repaired: false, reason: `合金不足（修复需 ${cost} 合金）` };
    }
    this.profile.alloy -= cost;
    this.profile.ownedVehicleIds.push(vehicleId);
    this.profile.discoveredWreckVehicleIds = this.profile.discoveredWreckVehicleIds.filter(
      item => item !== vehicleId,
    );
    this.saveProfile();
    return { repaired: true, reason: `已修复并入库【${vehicle.nameZh}】` };
  }

  /**
   * 使用基础底盘 + 粘结细胞 + 合金培育唯一生物科技战车。
   * @param {string} vehicleId - 生物科技战车编号。
   * @returns {{ bred: boolean, reason: string }}
   */
  breedBioVehicle(vehicleId) {
    const vehicle = findVehicleById(vehicleId);
    if (!vehicle || vehicle.id !== vehicleId || vehicle.unlockMode !== 'bio_breed') {
      return { bred: false, reason: '非生物细胞培育型载具' };
    }
    if (this.isVehicleOwned(vehicleId)) {
      return { bred: false, reason: '唯一生物战车已培育入库' };
    }
    const alloyCost = vehicle.purchaseAlloyCost ?? 380;
    const cellCost = vehicle.bioCellCost ?? 6;
    if ((this.profile.bioCells ?? 0) < cellCost) {
      return { bred: false, reason: `粘结细胞不足（需 ${cellCost} 个）` };
    }
    if (this.profile.alloy < alloyCost) {
      return { bred: false, reason: `合金不足（需 ${alloyCost} 合金）` };
    }
    this.profile.alloy -= alloyCost;
    this.profile.bioCells -= cellCost;
    this.profile.ownedVehicleIds.push(vehicleId);
    this.saveProfile();
    return { bred: true, reason: `生物培育成功：【${vehicle.nameZh}】已苏醒！` };
  }

  /**
   * 获取全部载具的拥有、租用、残破缴获、生物培育与成就解锁进度列表，供基地 UI 展示。
   * @returns {Array<Record<string, any>>}
   */
  listVehiclesForDisplay() {
    const discoveredWrecks = this.profile.discoveredWreckVehicleIds ?? [];
    return VEHICLE_CATALOG.map(vehicle => ({
      ...vehicle,
      owned: this.isVehicleOwned(vehicle.id),
      rented: this.profile.rentedVehicleId === vehicle.id,
      wreckDiscovered: discoveredWrecks.includes(vehicle.id),
      bioCellsOwned: this.profile.bioCells ?? 0,
      rescueProgress: this.profile.totalRescuedSurvivors,
    }));
  }

  /**
   * 获取全部能量核心列表及解锁状态，供基地 UI 展示。
   * @returns {Array<Record<string, any>>}
   */
  listEnergyCoresForDisplay() {
    return ENERGY_CORE_CATALOG.map(core => ({
      ...core,
      unlocked: this.profile.unlockedCoreIds.includes(core.id),
      equipped: this.profile.equippedCoreId === core.id,
      level: this.profile.coreLevels[core.id] ?? 0,
      ownedFuelCount: this.profile.coreFuels[core.fuelId] ?? 0,
    }));
  }

  /**
   * 从 localStorage 安全加载基地档案。
   * @returns {Record<string, any>}
   */
  loadProfile() {
    const fallback = this.createDefaultProfile();
    if (this.ignoreStorage) {
      return fallback;
    }
    try {
      const raw = globalThis.localStorage?.getItem(GARAGE_STORAGE_KEY);
      if (!raw) {
        return fallback;
      }
      const parsed = JSON.parse(raw);
      return {
        ...fallback,
        ...parsed,
        coreFuels: { ...fallback.coreFuels, ...(parsed.coreFuels ?? {}) },
        coreLevels: { ...fallback.coreLevels, ...(parsed.coreLevels ?? {}) },
        baseUpgradeLevels: { ...(parsed.baseUpgradeLevels ?? {}) },
        unlockedCoreIds:
          Array.isArray(parsed.unlockedCoreIds) && parsed.unlockedCoreIds.length > 0
            ? parsed.unlockedCoreIds
            : fallback.unlockedCoreIds,
      };
    } catch {
      return fallback;
    }
  }

  /**
   * 将基地档案安全写入 localStorage。
   * @returns {void}
   */
  saveProfile() {
    if (this.ignoreStorage) {
      return;
    }
    try {
      globalThis.localStorage?.setItem(GARAGE_STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // 无痕模式或存储受限时静默保留内存档案。
    }
  }
}
