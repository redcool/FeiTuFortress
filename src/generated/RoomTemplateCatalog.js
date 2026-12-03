// 本文件由 tools/build-data.mjs 从 data/*.csv 二进制编译产物自动生成，严禁手工修改。

export const ROGUELITE_CHAPTERS = Object.freeze([
  {
    "chapterIndex": 0,
    "id": "chapter_1_qingyan",
    "nameZh": "第一章：青岩封锁线",
    "subtitleZh": "大寂灭后第 50 年 · 719 突击队冲破天启外围防线",
    "enemyHealthScale": 1,
    "alloyRewardScale": 1,
    "theme": {
      "groundColor": "#53585e",
      "roadColor": "#3c4147",
      "accentColor": "#c95b3c",
      "skyZenithColor": "#283546",
      "skyHorizonColor": "#4c5b6a",
      "fogColor": "#3e4b58"
    },
    "roomsPerChapter": 8,
    "bossNameZh": "早期抹杀者原型机 SRU-PROTO"
  },
  {
    "chapterIndex": 1,
    "id": "chapter_2_baihe",
    "nameZh": "第二章：白河断桥",
    "subtitleZh": "寒潮河滩与混凝土桥墩阵地 · 拦截天启渡河集群",
    "enemyHealthScale": 1.22,
    "alloyRewardScale": 1.28,
    "theme": {
      "groundColor": "#465561",
      "roadColor": "#36414a",
      "accentColor": "#56b4d3",
      "skyZenithColor": "#1d2d3a",
      "skyHorizonColor": "#456072",
      "fogColor": "#354b5a"
    },
    "roomsPerChapter": 8,
    "bossNameZh": "白河重装渡河堡垒 BHL-MK2"
  },
  {
    "chapterIndex": 2,
    "id": "chapter_3_pingchuan",
    "nameZh": "第三章：平川地铁枢纽",
    "subtitleZh": "塌陷干线与锈铁走廊 · 突破密集雷达蜘蛛封锁网",
    "enemyHealthScale": 1.45,
    "alloyRewardScale": 1.58,
    "theme": {
      "groundColor": "#554b44",
      "roadColor": "#3a3430",
      "accentColor": "#d8833b",
      "skyZenithColor": "#2c231e",
      "skyHorizonColor": "#5c4a3e",
      "fogColor": "#483a31"
    },
    "roomsPerChapter": 8,
    "bossNameZh": "平川隧道掘进母体 PC-DRILL"
  },
  {
    "chapterIndex": 3,
    "id": "chapter_4_changan",
    "nameZh": "第四章：长安钢铁外环",
    "subtitleZh": "天启赤红高炉外环 · 最终决战指挥双核要塞",
    "enemyHealthScale": 1.72,
    "alloyRewardScale": 1.95,
    "theme": {
      "groundColor": "#473b3e",
      "roadColor": "#32292c",
      "accentColor": "#e0483e",
      "skyZenithColor": "#2a181d",
      "skyHorizonColor": "#5e2d33",
      "fogColor": "#472329"
    },
    "roomsPerChapter": 8,
    "bossNameZh": "长安天启双核要塞 CA-OMEGA"
  }
]);
export const ROOM_TEMPLATES = Object.freeze({
  "outpost_symmetry": {
    "id": "outpost_symmetry",
    "role": "outpost_start",
    "titleZh": "前哨启程阵地",
    "width": 52,
    "length": 58,
    "roadWidth": 12,
    "playerSpawn": {
      "x": 0,
      "z": 21
    },
    "obstacles": [
      {
        "x": -11,
        "z": 2,
        "width": 6,
        "depth": 3.2,
        "height": 2.6,
        "kind": "bunker"
      },
      {
        "x": 11,
        "z": 2,
        "width": 6,
        "depth": 3.2,
        "height": 2.6,
        "kind": "bunker"
      },
      {
        "x": -15,
        "z": -12,
        "width": 5,
        "depth": 2.4,
        "height": 1.9,
        "kind": "barricade"
      },
      {
        "x": 15,
        "z": -12,
        "width": 5,
        "depth": 2.4,
        "height": 1.9,
        "kind": "barricade"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -7,
        "z": -4
      },
      {
        "x": 7,
        "z": -4
      }
    ],
    "prisonCamps": [
      {
        "id": "start_camp",
        "x": 0,
        "z": -14,
        "regularSurvivorCount": 2,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "start_pad",
        "x": 15,
        "z": 12
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -9,
        "z": -5
      },
      {
        "typeId": "steel_fang_hound",
        "x": 9,
        "z": -5
      },
      {
        "typeId": "gunner_hunter",
        "x": -12,
        "z": -15
      },
      {
        "typeId": "gunner_hunter",
        "x": 12,
        "z": -15
      }
    ]
  },
  "standard_corridor": {
    "id": "standard_corridor",
    "role": "combat",
    "titleZh": "废墟公路封锁段",
    "width": 54,
    "length": 62,
    "roadWidth": 13,
    "playerSpawn": {
      "x": 0,
      "z": 23
    },
    "obstacles": [
      {
        "x": -10,
        "z": 6,
        "width": 6,
        "depth": 2.6,
        "height": 2.1,
        "kind": "barricade"
      },
      {
        "x": 10,
        "z": -4,
        "width": 6,
        "depth": 2.6,
        "height": 2.1,
        "kind": "barricade"
      },
      {
        "x": -13,
        "z": -15,
        "width": 6.5,
        "depth": 3.4,
        "height": 2.6,
        "kind": "bunker"
      },
      {
        "x": 13,
        "z": -15,
        "width": 6.5,
        "depth": 3.4,
        "height": 2.6,
        "kind": "bunker"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -6,
        "z": 0
      },
      {
        "x": 6,
        "z": -10
      },
      {
        "x": 0,
        "z": -16
      }
    ],
    "prisonCamps": [
      {
        "id": "corridor_camp",
        "x": -16,
        "z": -4,
        "regularSurvivorCount": 2,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "corridor_pad",
        "x": 15,
        "z": 12
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -6,
        "z": -2
      },
      {
        "typeId": "steel_fang_hound",
        "x": 6,
        "z": -8
      },
      {
        "typeId": "gunner_hunter",
        "x": -11,
        "z": -11
      },
      {
        "typeId": "gunner_hunter",
        "x": 11,
        "z": -11
      },
      {
        "typeId": "radar_spider",
        "x": 0,
        "z": -15,
        "patrolSpanX": 14
      },
      {
        "typeId": "cannon_turret",
        "x": 0,
        "z": -20
      }
    ]
  },
  "bridge_chokepoint": {
    "id": "bridge_chokepoint",
    "role": "combat",
    "titleZh": "河滩桥墩对称阵",
    "width": 56,
    "length": 64,
    "roadWidth": 14,
    "playerSpawn": {
      "x": 0,
      "z": 24
    },
    "obstacles": [
      {
        "x": -9,
        "z": 8,
        "width": 4.2,
        "depth": 4.2,
        "height": 3,
        "kind": "bunker"
      },
      {
        "x": 9,
        "z": 8,
        "width": 4.2,
        "depth": 4.2,
        "height": 3,
        "kind": "bunker"
      },
      {
        "x": -9,
        "z": -10,
        "width": 4.2,
        "depth": 4.2,
        "height": 3,
        "kind": "bunker"
      },
      {
        "x": 9,
        "z": -10,
        "width": 4.2,
        "depth": 4.2,
        "height": 3,
        "kind": "bunker"
      }
    ],
    "explosiveBarrels": [
      {
        "x": 0,
        "z": 2
      },
      {
        "x": -15,
        "z": -4
      },
      {
        "x": 15,
        "z": -4
      }
    ],
    "prisonCamps": [
      {
        "id": "bridge_camp",
        "x": 18,
        "z": -14,
        "regularSurvivorCount": 2,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "bridge_pad",
        "x": -16,
        "z": 14
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -5,
        "z": -2
      },
      {
        "typeId": "steel_fang_hound",
        "x": 5,
        "z": -2
      },
      {
        "typeId": "radar_spider",
        "x": 0,
        "z": -8,
        "patrolSpanX": 16
      },
      {
        "typeId": "gunner_hunter",
        "x": -15,
        "z": -14
      },
      {
        "typeId": "cannon_turret",
        "x": -11,
        "z": -20
      },
      {
        "typeId": "cannon_turret",
        "x": 11,
        "z": -20
      }
    ]
  },
  "crossfire_plaza": {
    "id": "crossfire_plaza",
    "role": "combat",
    "titleZh": "四象限交叉火力广场",
    "width": 58,
    "length": 64,
    "roadWidth": 13,
    "playerSpawn": {
      "x": 0,
      "z": 24
    },
    "obstacles": [
      {
        "x": -13,
        "z": 4,
        "width": 6,
        "depth": 2.6,
        "height": 2.2,
        "kind": "barricade"
      },
      {
        "x": 13,
        "z": 4,
        "width": 6,
        "depth": 2.6,
        "height": 2.2,
        "kind": "barricade"
      },
      {
        "x": 0,
        "z": -8,
        "width": 6.5,
        "depth": 3.4,
        "height": 2.5,
        "kind": "bunker"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -7,
        "z": -4
      },
      {
        "x": 7,
        "z": -4
      },
      {
        "x": -12,
        "z": -16
      },
      {
        "x": 12,
        "z": -16
      }
    ],
    "prisonCamps": [
      {
        "id": "plaza_camp",
        "x": -18,
        "z": -12,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      }
    ],
    "extractionPads": [
      {
        "id": "plaza_pad",
        "x": 17,
        "z": 13
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -8,
        "z": 0
      },
      {
        "typeId": "steel_fang_hound",
        "x": 8,
        "z": 0
      },
      {
        "typeId": "gunner_hunter",
        "x": -14,
        "z": -10
      },
      {
        "typeId": "gunner_hunter",
        "x": 14,
        "z": -10
      },
      {
        "typeId": "radar_spider",
        "x": 0,
        "z": -16,
        "patrolSpanX": 18
      },
      {
        "typeId": "fortress_side_turret",
        "x": 0,
        "z": -22
      }
    ]
  },
  "rescue_compound": {
    "id": "rescue_compound",
    "role": "rescue",
    "titleZh": "天启双拘押营区",
    "width": 56,
    "length": 64,
    "roadWidth": 12,
    "playerSpawn": {
      "x": 0,
      "z": 24
    },
    "obstacles": [
      {
        "x": 0,
        "z": 4,
        "width": 8,
        "depth": 2.8,
        "height": 2.2,
        "kind": "bunker"
      },
      {
        "x": -14,
        "z": -8,
        "width": 5.5,
        "depth": 2.5,
        "height": 2,
        "kind": "barricade"
      },
      {
        "x": 14,
        "z": -8,
        "width": 5.5,
        "depth": 2.5,
        "height": 2,
        "kind": "barricade"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -11,
        "z": -14
      },
      {
        "x": 11,
        "z": -14
      }
    ],
    "prisonCamps": [
      {
        "id": "rescue_west",
        "x": -17,
        "z": -16,
        "regularSurvivorCount": 2,
        "includesCaptain": false
      },
      {
        "id": "rescue_east",
        "x": 17,
        "z": -16,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      }
    ],
    "extractionPads": [
      {
        "id": "rescue_pad",
        "x": 0,
        "z": 13
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -10,
        "z": -4
      },
      {
        "typeId": "steel_fang_hound",
        "x": 10,
        "z": -4
      },
      {
        "typeId": "gunner_hunter",
        "x": -12,
        "z": -13
      },
      {
        "typeId": "gunner_hunter",
        "x": 12,
        "z": -13
      },
      {
        "typeId": "cannon_turret",
        "x": 0,
        "z": -19
      }
    ]
  },
  "elite_bunker": {
    "id": "elite_bunker",
    "role": "elite",
    "titleZh": "重甲炮塔精英防线",
    "width": 58,
    "length": 64,
    "roadWidth": 14,
    "playerSpawn": {
      "x": 0,
      "z": 24
    },
    "obstacles": [
      {
        "x": -12,
        "z": 5,
        "width": 6,
        "depth": 3.4,
        "height": 2.7,
        "kind": "bunker"
      },
      {
        "x": 12,
        "z": 5,
        "width": 6,
        "depth": 3.4,
        "height": 2.7,
        "kind": "bunker"
      },
      {
        "x": 0,
        "z": -7,
        "width": 7,
        "depth": 3,
        "height": 2.4,
        "kind": "bunker"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -8,
        "z": -12
      },
      {
        "x": 8,
        "z": -12
      },
      {
        "x": 0,
        "z": 0
      }
    ],
    "prisonCamps": [
      {
        "id": "elite_camp",
        "x": 17,
        "z": -3,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      }
    ],
    "extractionPads": [
      {
        "id": "elite_pad",
        "x": -16,
        "z": 14
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -8,
        "z": -2
      },
      {
        "typeId": "steel_fang_hound",
        "x": 8,
        "z": -2
      },
      {
        "typeId": "radar_spider",
        "x": -6,
        "z": -10,
        "patrolSpanX": 16
      },
      {
        "typeId": "radar_spider",
        "x": 6,
        "z": -16,
        "patrolSpanX": 16
      },
      {
        "typeId": "cannon_turret",
        "x": -14,
        "z": -18
      },
      {
        "typeId": "cannon_turret",
        "x": 14,
        "z": -18
      },
      {
        "typeId": "fortress_side_turret",
        "x": 0,
        "z": -21
      }
    ]
  },
  "oil_drum_gauntlet": {
    "id": "oil_drum_gauntlet",
    "role": "combat",
    "titleZh": "易爆油库伏击阵",
    "width": 54,
    "length": 62,
    "roadWidth": 12,
    "playerSpawn": {
      "x": 0,
      "z": 23
    },
    "obstacles": [
      {
        "x": -14,
        "z": 0,
        "width": 5.5,
        "depth": 3,
        "height": 2.3,
        "kind": "barricade"
      },
      {
        "x": 14,
        "z": 0,
        "width": 5.5,
        "depth": 3,
        "height": 2.3,
        "kind": "barricade"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -7,
        "z": 4
      },
      {
        "x": 7,
        "z": 4
      },
      {
        "x": 0,
        "z": -6
      },
      {
        "x": -9,
        "z": -14
      },
      {
        "x": 9,
        "z": -14
      }
    ],
    "prisonCamps": [
      {
        "id": "oil_camp",
        "x": 0,
        "z": -20,
        "regularSurvivorCount": 2,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "oil_pad",
        "x": 0,
        "z": 13
      }
    ],
    "enemies": [
      {
        "typeId": "steel_fang_hound",
        "x": -6,
        "z": 2
      },
      {
        "typeId": "steel_fang_hound",
        "x": 6,
        "z": 2
      },
      {
        "typeId": "steel_fang_hound",
        "x": 0,
        "z": -8
      },
      {
        "typeId": "gunner_hunter",
        "x": -10,
        "z": -12
      },
      {
        "typeId": "gunner_hunter",
        "x": 10,
        "z": -12
      },
      {
        "typeId": "radar_spider",
        "x": 0,
        "z": -16,
        "patrolSpanX": 16
      }
    ]
  },
  "field_depot_safe": {
    "id": "field_depot_safe",
    "role": "depot",
    "titleZh": "719 战前整备站（安全区）",
    "width": 52,
    "length": 54,
    "roadWidth": 14,
    "playerSpawn": {
      "x": 0,
      "z": 19
    },
    "obstacles": [
      {
        "x": -16,
        "z": 4,
        "width": 5,
        "depth": 3,
        "height": 2.4,
        "kind": "bunker"
      },
      {
        "x": 16,
        "z": 4,
        "width": 5,
        "depth": 3,
        "height": 2.4,
        "kind": "bunker"
      }
    ],
    "explosiveBarrels": [],
    "prisonCamps": [],
    "extractionPads": [
      {
        "id": "depot_pad",
        "x": 0,
        "z": 11
      }
    ],
    "enemies": []
  },
  "boss_symmetry": {
    "id": "boss_symmetry",
    "role": "boss",
    "titleZh": "天启要塞核心（关底 BOSS）",
    "width": 66,
    "length": 74,
    "roadWidth": 15,
    "playerSpawn": {
      "x": 0,
      "z": 28
    },
    "obstacles": [
      {
        "x": -14,
        "z": 6,
        "width": 7,
        "depth": 3.6,
        "height": 2.8,
        "kind": "bunker"
      },
      {
        "x": 14,
        "z": 6,
        "width": 7,
        "depth": 3.6,
        "height": 2.8,
        "kind": "bunker"
      },
      {
        "x": -19,
        "z": -10,
        "width": 6,
        "depth": 2.8,
        "height": 2.2,
        "kind": "barricade"
      },
      {
        "x": 19,
        "z": -10,
        "width": 6,
        "depth": 2.8,
        "height": 2.2,
        "kind": "barricade"
      }
    ],
    "explosiveBarrels": [
      {
        "x": -9,
        "z": -2
      },
      {
        "x": 9,
        "z": -2
      },
      {
        "x": -12,
        "z": -16
      },
      {
        "x": 12,
        "z": -16
      }
    ],
    "prisonCamps": [],
    "extractionPads": [],
    "enemies": [
      {
        "typeId": "fortress_side_turret",
        "x": -11,
        "z": -22
      },
      {
        "typeId": "fortress_side_turret",
        "x": 11,
        "z": -22
      },
      {
        "typeId": "prototype_eradicator_boss",
        "x": 0,
        "z": -26
      }
    ]
  }
});

/**
 * 按章节索引获取章节主题配置。
 * @param {number} chapterIndex - 章节索引（从 0 开始）。
 * @returns {Record<string, any>}
 */
export function findChapterByIndex(chapterIndex) {
  return ROGUELITE_CHAPTERS[chapterIndex] ?? ROGUELITE_CHAPTERS[0];
}

/**
 * 按模板编号获取房间空间模板。
 * @param {string} templateId - 模板唯一编号。
 * @returns {Record<string, any>}
 */
export function findRoomTemplateById(templateId) {
  return ROOM_TEMPLATES[templateId] ?? ROOM_TEMPLATES.standard_corridor;
}
