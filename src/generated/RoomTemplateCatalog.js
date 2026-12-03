// 本文件由 tools/build-data.mjs 从 data/*.csv 二进制编译产物自动生成，严禁手工修改。

export const ROGUELITE_CHAPTERS = Object.freeze([
  {
    "chapterIndex": 0,
    "id": "chapter_1_qingyan",
    "nameZh": "第一章：青岩封锁线",
    "subtitleZh": "大寂灭后第 50 年 · 719 突击队冲破天启外围防线",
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
        "x": 0,
        "z": 10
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
