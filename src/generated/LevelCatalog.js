// 本文件由 tools/build-data.mjs 从 data/*.csv 二进制编译产物自动生成，严禁手工修改。

export const LEVEL_CATALOG = Object.freeze([
  {
    "id": "qingyan_blockade",
    "order": 1,
    "nameZh": "第一战区：青岩封锁线",
    "briefingZh": "大寂灭后第 50 年。天启机械封锁了青岩南段公路，并设下四处拘押笼。炸开拘押笼救出幸存者，护送到 719 撤离坪，最终摧毁北端前哨要塞。",
    "width": 56,
    "length": 152,
    "spawnPoint": {
      "positionX": 0,
      "positionZ": -8
    },
    "roadWidth": 13,
    "obstacles": [
      {
        "id": "ruin_01",
        "kind": "ruin_wall",
        "positionX": -14,
        "positionZ": -24,
        "width": 8,
        "height": 2.8,
        "depth": 3.2
      },
      {
        "id": "ruin_02",
        "kind": "ruin_wall",
        "positionX": 14,
        "positionZ": -28,
        "width": 8,
        "height": 2.8,
        "depth": 3.2
      },
      {
        "id": "ruin_03",
        "kind": "steel_bunker",
        "positionX": 0,
        "positionZ": -48,
        "width": 7,
        "height": 2.4,
        "depth": 3.5
      },
      {
        "id": "ruin_04",
        "kind": "ruin_wall",
        "positionX": -16,
        "positionZ": -64,
        "width": 9,
        "height": 3,
        "depth": 3.2
      },
      {
        "id": "ruin_05",
        "kind": "ruin_wall",
        "positionX": 16,
        "positionZ": -76,
        "width": 9,
        "height": 3,
        "depth": 3.2
      },
      {
        "id": "ruin_06",
        "kind": "steel_bunker",
        "positionX": -10,
        "positionZ": -96,
        "width": 7,
        "height": 2.6,
        "depth": 3.5
      },
      {
        "id": "ruin_07",
        "kind": "steel_bunker",
        "positionX": 10,
        "positionZ": -96,
        "width": 7,
        "height": 2.6,
        "depth": 3.5
      },
      {
        "id": "ruin_08",
        "kind": "ruin_wall",
        "positionX": -18,
        "positionZ": -118,
        "width": 7,
        "height": 2.8,
        "depth": 3.2
      },
      {
        "id": "ruin_09",
        "kind": "ruin_wall",
        "positionX": 18,
        "positionZ": -118,
        "width": 7,
        "height": 2.8,
        "depth": 3.2
      }
    ],
    "explosiveBarrels": [
      {
        "id": "barrel_01",
        "positionX": -8,
        "positionZ": -32
      },
      {
        "id": "barrel_02",
        "positionX": 9,
        "positionZ": -44
      },
      {
        "id": "barrel_03",
        "positionX": -6,
        "positionZ": -72
      },
      {
        "id": "barrel_04",
        "positionX": 8,
        "positionZ": -102
      },
      {
        "id": "barrel_05",
        "positionX": -11,
        "positionZ": -128
      },
      {
        "id": "barrel_06",
        "positionX": 11,
        "positionZ": -128
      }
    ],
    "prisonCamps": [
      {
        "id": "prison_01",
        "positionX": -16,
        "positionZ": -38,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      },
      {
        "id": "prison_02",
        "positionX": 17,
        "positionZ": -58,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      },
      {
        "id": "prison_03",
        "positionX": -17,
        "positionZ": -86,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      },
      {
        "id": "prison_04",
        "positionX": 16,
        "positionZ": -108,
        "regularSurvivorCount": 2,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "extraction_01",
        "labelZh": "719-南段撤离坪",
        "positionX": 0,
        "positionZ": -68
      },
      {
        "id": "extraction_02",
        "labelZh": "719-前线撤离坪",
        "positionX": 0,
        "positionZ": -114
      }
    ],
    "enemies": [
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": -6,
        "positionZ": -26
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": 6,
        "positionZ": -28
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": -11,
        "positionZ": -39
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": 11,
        "positionZ": -47
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": 12,
        "positionZ": -56
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": 15,
        "positionZ": -62
      },
      {
        "enemyTypeId": "radar_spider",
        "positionX": 0,
        "positionZ": -78
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": -13,
        "positionZ": -89
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": 12,
        "positionZ": -92
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": -7,
        "positionZ": -105
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": 13,
        "positionZ": -111
      },
      {
        "enemyTypeId": "fortress_side_turret",
        "positionX": -12,
        "positionZ": -136
      },
      {
        "enemyTypeId": "fortress_side_turret",
        "positionX": 12,
        "positionZ": -136
      },
      {
        "enemyTypeId": "prototype_eradicator_boss",
        "positionX": 0,
        "positionZ": -141
      }
    ]
  },
  {
    "id": "iron_shell_relay",
    "order": 2,
    "nameZh": "第二战区：铁壳中继站",
    "briefingZh": "天启在旧工业区建立了重兵把守的铁壳中继站，火力网更加密集。优先救出红标队长强化重炮，逐层拆毁炮塔与要塞核心。",
    "width": 62,
    "length": 176,
    "spawnPoint": {
      "positionX": 0,
      "positionZ": -8
    },
    "roadWidth": 14,
    "obstacles": [
      {
        "id": "relay_01",
        "kind": "steel_bunker",
        "positionX": -12,
        "positionZ": -26,
        "width": 8,
        "height": 2.8,
        "depth": 3.6
      },
      {
        "id": "relay_02",
        "kind": "steel_bunker",
        "positionX": 12,
        "positionZ": -26,
        "width": 8,
        "height": 2.8,
        "depth": 3.6
      },
      {
        "id": "relay_03",
        "kind": "ruin_wall",
        "positionX": 0,
        "positionZ": -54,
        "width": 10,
        "height": 3,
        "depth": 3.4
      },
      {
        "id": "relay_04",
        "kind": "steel_bunker",
        "positionX": -18,
        "positionZ": -76,
        "width": 8,
        "height": 2.8,
        "depth": 3.8
      },
      {
        "id": "relay_05",
        "kind": "steel_bunker",
        "positionX": 18,
        "positionZ": -76,
        "width": 8,
        "height": 2.8,
        "depth": 3.8
      },
      {
        "id": "relay_06",
        "kind": "ruin_wall",
        "positionX": -11,
        "positionZ": -108,
        "width": 8,
        "height": 3,
        "depth": 3.4
      },
      {
        "id": "relay_07",
        "kind": "ruin_wall",
        "positionX": 11,
        "positionZ": -108,
        "width": 8,
        "height": 3,
        "depth": 3.4
      },
      {
        "id": "relay_08",
        "kind": "steel_bunker",
        "positionX": 0,
        "positionZ": -132,
        "width": 9,
        "height": 2.6,
        "depth": 3.5
      },
      {
        "id": "relay_09",
        "kind": "ruin_wall",
        "positionX": -20,
        "positionZ": -146,
        "width": 7,
        "height": 3,
        "depth": 3.4
      },
      {
        "id": "relay_10",
        "kind": "ruin_wall",
        "positionX": 20,
        "positionZ": -146,
        "width": 7,
        "height": 3,
        "depth": 3.4
      }
    ],
    "explosiveBarrels": [
      {
        "id": "rbarrel_01",
        "positionX": -7,
        "positionZ": -36
      },
      {
        "id": "rbarrel_02",
        "positionX": 7,
        "positionZ": -36
      },
      {
        "id": "rbarrel_03",
        "positionX": -10,
        "positionZ": -68
      },
      {
        "id": "rbarrel_04",
        "positionX": 10,
        "positionZ": -86
      },
      {
        "id": "rbarrel_05",
        "positionX": -6,
        "positionZ": -120
      },
      {
        "id": "rbarrel_06",
        "positionX": 6,
        "positionZ": -120
      },
      {
        "id": "rbarrel_07",
        "positionX": -12,
        "positionZ": -152
      },
      {
        "id": "rbarrel_08",
        "positionX": 12,
        "positionZ": -152
      }
    ],
    "prisonCamps": [
      {
        "id": "rprison_01",
        "positionX": -19,
        "positionZ": -40,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      },
      {
        "id": "rprison_02",
        "positionX": 19,
        "positionZ": -62,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      },
      {
        "id": "rprison_03",
        "positionX": -19,
        "positionZ": -96,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      },
      {
        "id": "rprison_04",
        "positionX": 19,
        "positionZ": -118,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      },
      {
        "id": "rprison_05",
        "positionX": -18,
        "positionZ": -136,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "rextraction_01",
        "labelZh": "719-中段撤离坪",
        "positionX": 0,
        "positionZ": -82
      },
      {
        "id": "rextraction_02",
        "labelZh": "719-总攻撤离坪",
        "positionX": 0,
        "positionZ": -142
      }
    ],
    "enemies": [
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": -8,
        "positionZ": -24
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": 8,
        "positionZ": -24
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": -14,
        "positionZ": -39
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": 13,
        "positionZ": -44
      },
      {
        "enemyTypeId": "radar_spider",
        "positionX": 0,
        "positionZ": -64
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": 15,
        "positionZ": -66
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": -12,
        "positionZ": -82
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": -15,
        "positionZ": -94
      },
      {
        "enemyTypeId": "radar_spider",
        "positionX": 0,
        "positionZ": -102
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": -15,
        "positionZ": -116
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": 15,
        "positionZ": -116
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": -12,
        "positionZ": -132
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": 12,
        "positionZ": -134
      },
      {
        "enemyTypeId": "fortress_side_turret",
        "positionX": -14,
        "positionZ": -160
      },
      {
        "enemyTypeId": "fortress_side_turret",
        "positionX": 14,
        "positionZ": -160
      },
      {
        "enemyTypeId": "prototype_eradicator_boss",
        "positionX": 0,
        "positionZ": -165
      }
    ]
  },
  {
    "id": "baihe_broken_bridge",
    "order": 3,
    "nameZh": "第三战区：白河断桥",
    "briefingZh": "天启军团在白河河滩桥头堡构筑了纵深炮火防线，将大批南撤幸存者困于河岸掩体。善用停驻蓄力与击杀刷冷却，撕开桥头要塞。",
    "width": 64,
    "length": 192,
    "spawnPoint": {
      "positionX": 0,
      "positionZ": -8
    },
    "roadWidth": 15,
    "obstacles": [
      {
        "id": "bridge_01",
        "kind": "ruin_wall",
        "positionX": -15,
        "positionZ": -28,
        "width": 9,
        "height": 2.9,
        "depth": 3.4
      },
      {
        "id": "bridge_02",
        "kind": "ruin_wall",
        "positionX": 15,
        "positionZ": -28,
        "width": 9,
        "height": 2.9,
        "depth": 3.4
      },
      {
        "id": "bridge_03",
        "kind": "steel_bunker",
        "positionX": 0,
        "positionZ": -56,
        "width": 11,
        "height": 2.8,
        "depth": 3.8
      },
      {
        "id": "bridge_04",
        "kind": "steel_bunker",
        "positionX": -19,
        "positionZ": -84,
        "width": 8,
        "height": 3,
        "depth": 3.8
      },
      {
        "id": "bridge_05",
        "kind": "steel_bunker",
        "positionX": 19,
        "positionZ": -84,
        "width": 8,
        "height": 3,
        "depth": 3.8
      },
      {
        "id": "bridge_06",
        "kind": "ruin_wall",
        "positionX": -11,
        "positionZ": -116,
        "width": 8,
        "height": 3,
        "depth": 3.5
      },
      {
        "id": "bridge_07",
        "kind": "ruin_wall",
        "positionX": 11,
        "positionZ": -116,
        "width": 8,
        "height": 3,
        "depth": 3.5
      },
      {
        "id": "bridge_08",
        "kind": "steel_bunker",
        "positionX": 0,
        "positionZ": -146,
        "width": 10,
        "height": 2.8,
        "depth": 3.6
      },
      {
        "id": "bridge_09",
        "kind": "ruin_wall",
        "positionX": -21,
        "positionZ": -164,
        "width": 8,
        "height": 3.1,
        "depth": 3.6
      },
      {
        "id": "bridge_10",
        "kind": "ruin_wall",
        "positionX": 21,
        "positionZ": -164,
        "width": 8,
        "height": 3.1,
        "depth": 3.6
      }
    ],
    "explosiveBarrels": [
      {
        "id": "bbarrel_01",
        "positionX": -8,
        "positionZ": -38
      },
      {
        "id": "bbarrel_02",
        "positionX": 8,
        "positionZ": -38
      },
      {
        "id": "bbarrel_03",
        "positionX": -10,
        "positionZ": -70
      },
      {
        "id": "bbarrel_04",
        "positionX": 10,
        "positionZ": -70
      },
      {
        "id": "bbarrel_05",
        "positionX": -8,
        "positionZ": -104
      },
      {
        "id": "bbarrel_06",
        "positionX": 8,
        "positionZ": -132
      },
      {
        "id": "bbarrel_07",
        "positionX": -13,
        "positionZ": -168
      },
      {
        "id": "bbarrel_08",
        "positionX": 13,
        "positionZ": -168
      }
    ],
    "prisonCamps": [
      {
        "id": "bprison_01",
        "positionX": -20,
        "positionZ": -44,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      },
      {
        "id": "bprison_02",
        "positionX": 20,
        "positionZ": -68,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      },
      {
        "id": "bprison_03",
        "positionX": -20,
        "positionZ": -102,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      },
      {
        "id": "bprison_04",
        "positionX": 20,
        "positionZ": -128,
        "regularSurvivorCount": 2,
        "includesCaptain": true
      },
      {
        "id": "bprison_05",
        "positionX": -19,
        "positionZ": -152,
        "regularSurvivorCount": 3,
        "includesCaptain": false
      }
    ],
    "extractionPads": [
      {
        "id": "bextraction_01",
        "labelZh": "719-南桥撤离坪",
        "positionX": 0,
        "positionZ": -92
      },
      {
        "id": "bextraction_02",
        "labelZh": "719-河滩总攻撤离坪",
        "positionX": 0,
        "positionZ": -156
      }
    ],
    "enemies": [
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": -9,
        "positionZ": -24
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": 9,
        "positionZ": -24
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": -15,
        "positionZ": -40
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": 14,
        "positionZ": -46
      },
      {
        "enemyTypeId": "radar_spider",
        "positionX": 0,
        "positionZ": -68
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": 16,
        "positionZ": -72
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": -11,
        "positionZ": -88
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": 12,
        "positionZ": -94
      },
      {
        "enemyTypeId": "radar_spider",
        "positionX": 0,
        "positionZ": -110
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": -16,
        "positionZ": -124
      },
      {
        "enemyTypeId": "cannon_turret",
        "positionX": 16,
        "positionZ": -124
      },
      {
        "enemyTypeId": "gunner_hunter",
        "positionX": -13,
        "positionZ": -142
      },
      {
        "enemyTypeId": "steel_fang_hound",
        "positionX": 13,
        "positionZ": -144
      },
      {
        "enemyTypeId": "radar_spider",
        "positionX": 0,
        "positionZ": -158
      },
      {
        "enemyTypeId": "fortress_side_turret",
        "positionX": -15,
        "positionZ": -175
      },
      {
        "enemyTypeId": "fortress_side_turret",
        "positionX": 15,
        "positionZ": -175
      },
      {
        "enemyTypeId": "prototype_eradicator_boss",
        "positionX": 0,
        "positionZ": -181
      }
    ]
  }
]);
export const LEVEL_COUNT = LEVEL_CATALOG.length;

/**
 * 按索引获取关卡配置，越界时安全回退至第一关。
 * @param {number} levelIndex - 从 0 开始的关卡索引。
 * @returns {Record<string, unknown>} 关卡配置对象。
 */
export function findLevelByIndex(levelIndex) {
  return LEVEL_CATALOG[levelIndex] ?? LEVEL_CATALOG[0];
}

/**
 * 按关卡编号获取关卡配置。
 * @param {string} levelId - 关卡唯一编号。
 * @returns {Record<string, unknown>} 关卡配置对象。
 */
export function findLevelById(levelId) {
  return LEVEL_CATALOG.find(level => level.id === levelId) ?? LEVEL_CATALOG[0];
}
