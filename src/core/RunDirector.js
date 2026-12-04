/**
 * Roguelite 8 房章节行程编排器（战车版《哈迪斯》）。
 * 原因：负责单大章 8 房（1 启程前哨 + 5 三选路推进 + 1 战前整备 + 1 对称关底 BOSS）的房间装配、
 *       难度递增与北侧 3 道不重复路线闸门生成（含低血量补甲保底规则）。
 */
import { ROGUELITE_RULES } from '../generated/GameTuning.js';
import {
  ROGUELITE_CHAPTERS,
  findChapterByIndex,
  findRoomTemplateById,
} from '../generated/RoomTemplateCatalog.js';

const ROUTE_PRESETS = Object.freeze([
  {
    routeId: 'fire_corridor',
    templateId: 'standard_corridor',
    titleZh: '火控封锁道',
    badgeZh: '火控派强化',
    rewardFaction: 'fire_control',
    accentColor: '#f2a43b',
    alloyBonus: 18,
    rarityShift: 0,
  },
  {
    routeId: 'bridge_fire',
    templateId: 'bridge_chokepoint',
    titleZh: '桥墩交叉道',
    badgeZh: '火控·高合金',
    rewardFaction: 'fire_control',
    accentColor: '#56c2ff',
    alloyBonus: 26,
    rarityShift: 0,
  },
  {
    routeId: 'demolition_oil',
    templateId: 'oil_drum_gauntlet',
    titleZh: '油库爆破阵',
    badgeZh: '爆破派强化',
    rewardFaction: 'demolition',
    accentColor: '#e85d3f',
    alloyBonus: 22,
    rarityShift: 0,
  },
  {
    routeId: 'crossfire_plaza',
    templateId: 'crossfire_plaza',
    titleZh: '交叉火力场',
    badgeZh: '铁甲冲锋派',
    rewardFaction: 'iron_ram',
    accentColor: '#f59e0b',
    alloyBonus: 28,
    rarityShift: 0,
  },
  {
    routeId: 'rescue_compound',
    templateId: 'rescue_compound',
    titleZh: '719 救援营区',
    badgeZh: '支援派·补甲',
    rewardFaction: 'rescue_support',
    accentColor: '#43d69c',
    alloyBonus: 20,
    rarityShift: 1,
  },
  {
    routeId: 'elite_bunker',
    templateId: 'elite_bunker',
    titleZh: '精英赏金防线',
    badgeZh: '高合金·精良+',
    rewardFaction: 'iron_ram',
    accentColor: '#b96cff',
    alloyBonus: 44,
    rarityShift: 1,
  },
]);

export class RunDirector {
  /**
   * 创建全新的单章 8 房肉鸽行程状态。
   * @param {number} [chapterIndex] - 章节索引（0 为第一章青岩封锁线）。
   * @returns {Record<string, any>} 行程状态对象。
   */
  createChapterRun(chapterIndex = 0) {
    const chapter = findChapterByIndex(chapterIndex);
    return {
      chapterIndex: chapter.chapterIndex,
      chapterId: chapter.id,
      chapterNameZh: chapter.nameZh,
      totalRooms: chapter.roomsPerChapter ?? ROGUELITE_RULES.roomsPerChapter,
      currentRoomNumber: 1,
      currentRouteMeta: {
        routeId: 'outpost_start',
        templateId: 'outpost_symmetry',
        titleZh: '前哨启程阵地',
        badgeZh: '对称热身',
        rewardFaction: null,
        accentColor: '#56c2ff',
        alloyBonus: 15,
        rarityShift: 0,
      },
      roomsClearedCount: 0,
      runAlloyEarned: 0,
      runFuelEarned: 0,
      runBioCellsEarned: 0,
      capturedWreckIds: [],
      runRescuedSurvivors: 0,
      roomHistory: ['outpost_symmetry'],
    };
  }

  /**
   * 将当前房间的模板编译为与 GameStateFactory / SceneRenderer 完全兼容的 levelDefinition。
   * @param {Record<string, any>} runState - 当前肉鸽行程状态。
   * @returns {Record<string, any>} 标准化战区定义对象。
   */
  buildCurrentRoomLevelDefinition(runState) {
    const chapter = findChapterByIndex(runState.chapterIndex);
    const template = findRoomTemplateById(runState.currentRouteMeta.templateId);
    const roomNumber = runState.currentRoomNumber;
    const totalRooms = runState.totalRooms;
    const chapterHealthScale = chapter.enemyHealthScale ?? 1.0;
    const roomDepthScale = 1 + (roomNumber - 1) * 0.05;
    // 将模板对称本地坐标 z ∈ [-length/2, +length/2] 平移到引擎统一世界坐标 z ∈ [-length, 0]
    const shiftToWorldZ = localZ => Number((localZ - template.length * 0.5).toFixed(2));

    return {
      id: `${chapter.id}_room_${roomNumber}_${template.id}`,
      nameZh: `${chapter.nameZh} · 房间 ${roomNumber}/${totalRooms}（${template.titleZh}）`,
      subtitleZh: `${runState.currentRouteMeta.badgeZh} · 生存优先`,
      briefingZh: `${chapter.subtitleZh}（共 ${ROGUELITE_CHAPTERS.length} 章 × ${totalRooms} 房：前哨启程 → 5 推进 → 战前整备 → 关底 BOSS）`,
      width: template.width,
      length: template.length,
      roadWidth: template.roadWidth,
      roomRole: template.role,
      roomNumber,
      totalRooms,
      chapterIndex: chapter.chapterIndex,
      chapterCount: ROGUELITE_CHAPTERS.length,
      enemyHealthScale: Number((chapterHealthScale * roomDepthScale).toFixed(2)),
      alloyRewardScale: chapter.alloyRewardScale ?? 1.0,
      chapterBossNameZh: chapter.bossNameZh,
      theme: chapter.theme,
      spawnPoint: {
        positionX: template.playerSpawn.x,
        positionZ: shiftToWorldZ(template.playerSpawn.z),
      },
      obstacles: template.obstacles.map((item, index) => ({
        id: `${template.id}_obs_${index + 1}`,
        positionX: item.x,
        positionZ: shiftToWorldZ(item.z),
        width: item.width,
        depth: item.depth,
        height: item.height,
        kind: item.kind,
      })),
      explosiveBarrels: template.explosiveBarrels.map((item, index) => ({
        id: `${template.id}_barrel_${index + 1}`,
        positionX: item.x,
        positionZ: shiftToWorldZ(item.z),
      })),
      prisonCamps: template.prisonCamps.map(item => ({
        id: item.id,
        positionX: item.x,
        positionZ: shiftToWorldZ(item.z),
        regularSurvivorCount: item.regularSurvivorCount,
        includesCaptain: Boolean(item.includesCaptain),
      })),
      extractionPads: template.extractionPads.map((item, index) => ({
        id: item.id,
        labelZh: `719 撤离坪 ${index + 1}`,
        positionX: item.x,
        positionZ: shiftToWorldZ(item.z),
      })),
      enemies: template.enemies.map(item => ({
        enemyTypeId: item.typeId,
        positionX: item.x,
        positionZ: shiftToWorldZ(item.z),
        patrolSpanX: item.patrolSpanX ?? 12,
      })),
    };
  }

  /**
   * 为当前房间生成北侧待选路线闸门（推进阶段 3 选 1，整备前与 BOSS 前开启专属大门）。
   * @param {Record<string, any>} runState - 当前肉鸽行程状态。
   * @param {Record<string, any>} vehicleState - 当前玩家载具状态（用于低血量补甲保底）。
   * @returns {Array<Record<string, any>>} 路线闸门候选数组。
   */
  generateNextRouteChoices(runState, vehicleState) {
    const nextRoomNumber = runState.currentRoomNumber + 1;
    const totalRooms = runState.totalRooms;

    // 房间 6 → 房间 7：统一驶入 719 战前整备站（安全区）
    if (nextRoomNumber === totalRooms - 1) {
      return [
        {
          routeId: 'field_depot_safe',
          templateId: 'field_depot_safe',
          titleZh: '719 战前整备站',
          badgeZh: '补装甲·买强化',
          rewardFaction: null,
          accentColor: '#43d69c',
          alloyBonus: 0,
          rarityShift: 0,
        },
      ];
    }

    // 房间 7 → 房间 8：驶入与房间 1 首尾对称呼应的关底要塞 BOSS 房
    if (nextRoomNumber >= totalRooms) {
      return [
        {
          routeId: 'boss_symmetry',
          templateId: 'boss_symmetry',
          titleZh: '天启要塞核心',
          badgeZh: '关底 BOSS 决战',
          rewardFaction: null,
          accentColor: '#ff4f4f',
          alloyBonus: 90,
          rarityShift: 2,
        },
      ];
    }

    // 房间 1→2 到 5→6：稳定提供 3 条互不重复的路线闸门
    const totalDefenseNow = (vehicleState?.hitPoints ?? 100) + (vehicleState?.armorPlates ?? 0);
    const totalDefenseMax =
      (vehicleState?.maximumHitPoints ?? 100) + (vehicleState?.maximumArmorPlates ?? 60);
    const lowDefenseRatio = totalDefenseMax > 0 ? totalDefenseNow / totalDefenseMax : 1;

    /** @type {Array<Record<string, any>>} */
    const selected = [];
    const pool = ROUTE_PRESETS.slice();

    // 低护甲保底：总防护低于 50% 时必刷“719 救援营区（补甲）”
    if (lowDefenseRatio < 0.5) {
      const rescueIndex = pool.findIndex(item => item.routeId === 'rescue_compound');
      if (rescueIndex >= 0) {
        selected.push(pool.splice(rescueIndex, 1)[0]);
      }
    }

    // 中后期（第 3~5 房）保证提供一次高收益精英赏金防线
    if (nextRoomNumber >= 3 && nextRoomNumber <= 5) {
      const eliteIndex = pool.findIndex(item => item.routeId === 'elite_bunker');
      if (eliteIndex >= 0) {
        selected.push(pool.splice(eliteIndex, 1)[0]);
      }
    }

    // 用确定性偏移补齐剩余闸门至 3 道，保证每次分支有变化且单元测试可复现
    let cursor = (runState.currentRoomNumber * 7 + runState.roomsClearedCount * 3) % pool.length;
    while (selected.length < 3 && pool.length > 0) {
      const pickIndex = cursor % pool.length;
      selected.push(pool.splice(pickIndex, 1)[0]);
      cursor += 1;
    }

    return selected.slice(0, 3);
  }

  /**
   * 推进至玩家选定闸门对应的下一房间。
   * @param {Record<string, any>} runState - 当前肉鸽行程状态。
   * @param {Record<string, any>} chosenRoute - 玩家驶入的闸门配置。
   * @returns {Record<string, any>} 更新后的行程状态。
   */
  advanceToChosenRoute(runState, chosenRoute) {
    runState.currentRoomNumber += 1;
    runState.currentRouteMeta = { ...chosenRoute };
    runState.roomHistory.push(chosenRoute.templateId);
    return runState;
  }

  /**
   * 击败当前章关底 BOSS 后，检查是否仍有下一大章并切换至下一章第 1 房（保留全部强化构筑）。
   * @param {Record<string, any>} runState - 当前肉鸽行程状态。
   * @returns {boolean} 是否成功进入下一大章（已通关全部 4 章则返回 false）。
   */
  advanceToNextChapter(runState) {
    const nextIndex = runState.chapterIndex + 1;
    if (nextIndex >= ROGUELITE_CHAPTERS.length) {
      return false;
    }
    const nextChapter = findChapterByIndex(nextIndex);
    runState.chapterIndex = nextChapter.chapterIndex;
    runState.chapterId = nextChapter.id;
    runState.chapterNameZh = nextChapter.nameZh;
    runState.totalRooms = nextChapter.roomsPerChapter ?? ROGUELITE_RULES.roomsPerChapter;
    runState.currentRoomNumber = 1;
    runState.currentRouteMeta = {
      routeId: 'outpost_start',
      templateId: 'outpost_symmetry',
      titleZh: '前哨启程阵地',
      badgeZh: `第 ${nextIndex + 1} 章启程`,
      rewardFaction: null,
      accentColor: nextChapter.theme.accentColor,
      alloyBonus: 20,
      rarityShift: 1,
    };
    runState.roomHistory.push(`chapter_${nextIndex + 1}_outpost_symmetry`);
    return true;
  }

  /**
   * 返回当前章节之后是否还有下一大章。
   * @param {Record<string, any> | null} runState - 当前行程状态。
   * @returns {boolean}
   */
  hasNextChapter(runState) {
    return Boolean(runState && runState.chapterIndex + 1 < ROGUELITE_CHAPTERS.length);
  }
}
