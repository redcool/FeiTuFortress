/**
 * 《废土要塞》核心模拟逻辑单元测试（v0.0.4.0：纯驾驶 + 双武器自动索敌 + 三选一战术强化 + 5 战区）。
 * 原因：验证编排器、纯移动驾驶、双武器自动索敌与冷却节拍、营救撤离闭环、三选一强化、5 战区加载、战绩持久化与 3D 模型构建。
 * 用法：node --test tests/simulation.test.mjs
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioSynthesizer } from '../src/audio/AudioSynthesizer.js';
import { GameOrchestrator } from '../src/core/GameOrchestrator.js';
import { ProgressStorage } from '../src/core/ProgressStorage.js';
import { BattlefieldEffects } from '../src/render/BattlefieldEffects.js';
import { MeshFactory } from '../src/render/MeshFactory.js';
import { LEVEL_COUNT } from '../src/generated/LevelCatalog.js';
import { UPGRADE_CATALOG } from '../src/generated/UpgradeCatalog.js';
import { VEHICLE_CATALOG } from '../src/generated/VehicleCatalog.js';
import { createFillLight, createSkyGradient, createSunLight } from '../vendor/VisualKit.js';

/**
 * 构造纯驾驶输入快照（无任何手动开火按键）。
 * @param {{ moveX?: number, moveZ?: number }} [overrides] - 移动方向覆盖。
 * @returns {{ moveX: number, moveZ: number }} 驾驶输入快照。
 */
function createDriveInput(overrides = {}) {
  return {
    moveX: 0,
    moveZ: 0,
    ...overrides,
  };
}

test('双载具切换：轻骑突击吉普与铁盾装甲车属性与重炮冷却区分明确', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  const jeepSummary = orchestrator.getSummarySnapshot();
  assert.equal(jeepSummary.vehicleId, 'agency_jeep_light');
  assert.equal(jeepSummary.maximumHitPoints, 100);
  assert.equal(jeepSummary.passengerCapacity, 6);

  orchestrator.selectVehicle('agency_armored_shield');
  const armoredSummary = orchestrator.getSummarySnapshot();
  assert.equal(armoredSummary.vehicleId, 'agency_armored_shield');
  assert.equal(armoredSummary.maximumHitPoints, 165);
  assert.equal(armoredSummary.passengerCapacity, 8);
});

test('载具驾驶与地图碰撞：向北行驶推进且不会越出战区边界', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  orchestrator.startMission();
  const initialZ = orchestrator.missionState.vehicle.positionZ;

  for (let stepIndex = 0; stepIndex < 30; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput({ moveZ: -1 }), 0.02);
  }
  assert.ok(orchestrator.missionState.vehicle.positionZ < initialZ - 3.0);

  for (let stepIndex = 0; stepIndex < 200; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput({ moveX: -1 }), 0.03);
  }
  const westBoundary = -orchestrator.missionState.levelDefinition.width * 0.5;
  assert.ok(orchestrator.missionState.vehicle.positionX > westBoundary);
});

test('纯驾驶自动索敌与冷却策略：靠近拘押所自动锁定轰毁并进入重炮冷却', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  orchestrator.startMission();

  // 屏蔽敌军，专注验证自动索敌对拘押所的锁定、发射与冷却节拍。
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }

  const captainPrison = orchestrator.missionState.prisonCamps.find(item => item.includesCaptain);
  assert.ok(captainPrison, '第一战区应包含红标队长拘押所');

  const vehicle = orchestrator.missionState.vehicle;
  vehicle.positionX = captainPrison.positionX;
  vehicle.positionZ = captainPrison.positionZ + 8.0;
  vehicle.hitPoints = 70;

  // 不传任何开火按键，仅执行模拟步进，验证自动锁敌并自动发炮进入冷却。
  const firstStepEvents = orchestrator.stepSimulation(createDriveInput(), 0.02);
  assert.ok(
    firstStepEvents.some(domainEvent => domainEvent.kind === 'explosive_fired'),
    '重炮就绪且拘押所在射程内时应自动发射破甲榴弹',
  );
  assert.ok(
    vehicle.explosiveCooldownRemainingSeconds > 1.0,
    '发射重炮后应进入清晰可见的冷却周期',
  );
  assert.equal(vehicle.lockedExplosiveTarget?.id, captainPrison.id);

  // 继续模拟让抛物线榴弹精准落地炸毁拘押所并让幸存者自动登车。
  for (let stepIndex = 0; stepIndex < 160; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }

  assert.equal(captainPrison.destroyed, true, '自动发射的破甲榴弹应精准炸毁拘押所');
  assert.equal(vehicle.carriedSurvivors.length, captainPrison.regularSurvivorCount + 1);
  assert.equal(vehicle.explosiveWeaponLevel, 2, '红标队长登车应触发副武器升级至 2 级');

  // 驶入第一座 719 撤离坪并停留卸载全部乘客。
  const firstPad = orchestrator.missionState.extractionPads[0];
  vehicle.positionX = firstPad.positionX;
  vehicle.positionZ = firstPad.positionZ;
  const scoreBeforeExtraction = orchestrator.missionState.score;
  const hitPointsBeforeExtraction = vehicle.hitPoints;

  for (let stepIndex = 0; stepIndex < 90; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }

  assert.equal(vehicle.carriedSurvivors.length, 0, '停靠撤离坪后车内幸存者应全部撤离');
  assert.equal(
    orchestrator.missionState.rescuedSurvivorsCount,
    captainPrison.regularSurvivorCount + 1,
  );
  assert.ok(orchestrator.missionState.score > scoreBeforeExtraction, '撤离交付应增加战功积分');
  assert.ok(vehicle.hitPoints > hitPointsBeforeExtraction, '撤离交付应修复部分载具装甲');
});

test('油桶战术优先级：油桶旁有天启敌军时自动优先引爆并消灭周边敌军', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  orchestrator.startMission();

  const targetBarrel = orchestrator.missionState.explosiveBarrels[0];
  const targetHound = orchestrator.missionState.enemies.find(
    enemy => enemy.enemyTypeId === 'steel_fang_hound',
  );
  assert.ok(targetBarrel && targetHound, '第一战区应存在油桶与钢牙猎犬');

  targetHound.positionX = targetBarrel.positionX + 2.0;
  targetHound.positionZ = targetBarrel.positionZ;
  const vehicle = orchestrator.missionState.vehicle;
  vehicle.positionX = targetBarrel.positionX;
  vehicle.positionZ = targetBarrel.positionZ + 7.0;

  // 纯驾驶零按键：自动机枪与重炮锁定聚怪油桶并引爆。
  for (let stepIndex = 0; stepIndex < 55; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }

  assert.equal(targetBarrel.destroyed, true, '自动索敌应优先引爆身旁有敌军的油桶');
  assert.equal(targetHound.destroyed, true, '油桶范围爆炸应直接消灭紧邻的钢牙猎犬');
});

test('胜负判定：逼近残血关底 BOSS 自动锁定击毁通关；装甲归零战败', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  orchestrator.startMission();

  const bossEntity = orchestrator.missionState.enemies.find(
    enemy => enemy.behavior === 'fortress_boss',
  );
  assert.ok(bossEntity, '战区北端应部署关底 BOSS');

  bossEntity.hitPoints = 20;
  const vehicle = orchestrator.missionState.vehicle;
  vehicle.positionX = bossEntity.positionX;
  vehicle.positionZ = bossEntity.positionZ + 9.0;

  for (let stepIndex = 0; stepIndex < 55; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  assert.equal(orchestrator.missionState.phase, 'victory');

  orchestrator.resetMission('playing');
  orchestrator.processCollectedEvents([
    {
      kind: 'player_hit_requested',
      damage: 999,
      positionX: 0,
      positionZ: -8,
    },
  ]);
  assert.equal(orchestrator.missionState.phase, 'defeat');
});

test('三维模型与光照工厂：所有战区地形、双载具、敌军 BOSS 与天光阴影均正常构建且无 NaN', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  const meshFactory = new MeshFactory();
  const missionState = orchestrator.missionState;

  const terrainGroup = meshFactory.createBattlefieldTerrain(missionState.levelDefinition);
  assert.ok(terrainGroup.children.length > 5, '战区地形组应包含地面、道路、标线与围墙');

  for (const vehicleProfile of VEHICLE_CATALOG) {
    const vehicleBundle = meshFactory.createPlayerVehicleMesh(vehicleProfile);
    assert.equal(vehicleBundle.passengerDots.length, vehicleProfile.passengerCapacity);
  }

  for (const enemy of missionState.enemies) {
    const enemyMesh = meshFactory.createEnemyMesh(enemy);
    assert.ok(enemyMesh.children.length >= 2, `敌军 ${enemy.enemyTypeId} 模型应成功装配`);
  }

  const prisonBundle = meshFactory.createPrisonCampMesh(missionState.prisonCamps[0]);
  assert.ok(prisonBundle.intactGroup.children.length > 0);

  const extractionBundle = meshFactory.createExtractionPadMesh(missionState.extractionPads[0]);
  assert.ok(extractionBundle.rootGroup.children.length > 0);
  assert.ok(extractionBundle.chopperGroup && extractionBundle.rotorGroup, '撤离坪应包含 719 运输直升机模型');

  const captainMesh = meshFactory.createSurvivorMesh({ isCaptain: true });
  assert.ok(captainMesh.children.length >= 3);

  const sunLight = createSunLight({
    color: '#fff2dc',
    intensity: 2.0,
    position: { x: 26, y: 46, z: 22 },
    radius: 46,
    mapSize: 2048,
  });
  assert.ok(Number.isFinite(sunLight.position.x) && Number.isFinite(sunLight.position.y));
  const fillLight = createFillLight({
    skyColor: '#cfd6dc',
    groundColor: '#594e45',
    intensity: 1.35,
  });
  assert.ok(fillLight.intensity > 0);
  const skyDome = createSkyGradient({
    zenith: '#5a636c',
    horizon: '#9ba1a6',
    ground: '#6d655b',
    radius: 170,
  });
  assert.ok(skyDome.geometry);
});

test('冷却策略机制与第三战区：停驻蓄力触发过载重炮、击毁敌军缩减冷却、白河断桥直升机降落', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true, initialLevelIndex: 2 });
  assert.equal(orchestrator.missionState.levelDefinition.id, 'baihe_broken_bridge');
  orchestrator.startMission();

  // 屏蔽全部敌军，测试无目标原地停稳 0.8 秒后进入“过载就绪”状态。
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }
  const vehicle = orchestrator.missionState.vehicle;
  vehicle.explosiveCooldownRemainingSeconds = 1.65;
  for (let stepIndex = 0; stepIndex < 45; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  assert.equal(vehicle.explosiveOvercharged, true, '停稳超过蓄力阈值应激活过载精准齐射');
  assert.ok(
    vehicle.explosiveCooldownRemainingSeconds < 0.3,
    '停驻蓄力应显著加快重炮装填速度',
  );

  // 测试击毁敌军缩减重炮冷却：将重炮冷却设为 1.2 秒，注入一次 enemy_destroyed 事件。
  vehicle.explosiveCooldownRemainingSeconds = 1.2;
  orchestrator.processCollectedEvents([
    {
      kind: 'enemy_destroyed',
      enemyId: 'test_hound',
      enemyTypeId: 'steel_fang_hound',
      behavior: 'chaser',
      positionX: 0,
      positionZ: -10,
      scoreGain: 120,
    },
  ]);
  assert.ok(
    vehicle.explosiveCooldownRemainingSeconds < 0.8,
    '击毁天启敌军应立即返还重炮冷却时间',
  );

  // 测试载客逼近撤离坪时 719 运输直升机自动下降悬停。
  const pad = orchestrator.missionState.extractionPads[0];
  vehicle.carriedSurvivors.push({ id: 999, isCaptain: false });
  vehicle.positionX = pad.positionX;
  vehicle.positionZ = pad.positionZ + 10.0;
  const initialAltitude = pad.chopperAltitude;

  for (let stepIndex = 0; stepIndex < 40; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  assert.equal(pad.chopperActive, true);
  assert.ok(pad.chopperAltitude < initialAltitude - 5.0, '载客靠近撤离坪时 719 直升机应下降悬停');
});

test('战场 3D 粒子与曳光特效系统：各类战斗与营救事件均能无错触发并步进更新', () => {
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  orchestrator.startMission();
  const effects = new BattlefieldEffects();

  orchestrator.missionState.vehicle.lockedMachineGunTarget = {
    positionX: 0,
    positionZ: -20,
  };
  effects.handleDomainEvent(
    { kind: 'machine_gun_fired', positionX: 0, positionZ: -8 },
    orchestrator.missionState,
  );
  effects.handleDomainEvent(
    { kind: 'explosive_fired', positionX: 0, positionZ: -8, overcharged: true },
    orchestrator.missionState,
  );
  effects.handleDomainEvent(
    { kind: 'explosion', positionX: 0, positionZ: -16, radius: 5.0 },
    orchestrator.missionState,
  );
  effects.handleDomainEvent(
    { kind: 'prison_destroyed', positionX: -12, positionZ: -38 },
    orchestrator.missionState,
  );
  effects.handleDomainEvent(
    { kind: 'survivor_extracted', positionX: 0, positionZ: -68, isCaptain: true },
    orchestrator.missionState,
  );

  orchestrator.missionState.vehicle.velocityZ = -10;
  effects.updateEffects(orchestrator.missionState, 0.016, null);

  const diagnostics = effects.getDiagnostics();
  assert.ok(diagnostics.systems.length >= 6, '应注册全部核心粒子系统');
  assert.ok(diagnostics.beams.machineGunTracer, '应注册机枪曳光光束系统');
});

test('战局内三选一战术强化：交付 3 名幸存者触发空投，联装机枪实现双发齐射，复合装甲提升上限', () => {
  assert.equal(UPGRADE_CATALOG.length, 24, 'upgrades.csv 应编译出 24 张战术强化卡（20 常规 + 4 双系传奇）');
  const orchestrator = new GameOrchestrator({ silentLogs: true });
  orchestrator.startMission();

  // 屏蔽全部敌军，专测营救 3 名幸存者触发三选一空投。
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }

  const vehicle = orchestrator.missionState.vehicle;
  const firstPad = orchestrator.missionState.extractionPads[0];
  vehicle.positionX = firstPad.positionX;
  vehicle.positionZ = firstPad.positionZ;
  vehicle.carriedSurvivors.push(
    { id: 101, isCaptain: false },
    { id: 102, isCaptain: false },
    { id: 103, isCaptain: false },
  );

  for (let stepIndex = 0; stepIndex < 80; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }

  assert.equal(
    orchestrator.missionState.phase,
    'choosing_upgrade',
    '交付满 3 名幸存者应暂停战局并进入三选一战术空投阶段',
  );
  assert.equal(
    orchestrator.missionState.pendingUpgradeChoices.length,
    3,
    '战术空投面板应提供 3 张互不重复的候选强化卡',
  );

  // 直接验证选择“联装重机枪”并恢复战斗，然后校验一次齐射发出 2 发平行机枪弹。
  const appliedTwinGun = orchestrator.chooseTacticalUpgrade('twin_machine_gun');
  assert.equal(appliedTwinGun, true);
  assert.equal(orchestrator.missionState.phase, 'playing');
  assert.equal(vehicle.tacticalModifiers.machineGunProjectileCount, 2);

  const testTarget = orchestrator.missionState.enemies[0];
  testTarget.destroyed = false;
  testTarget.hitPoints = 200;
  testTarget.positionX = vehicle.positionX;
  testTarget.positionZ = vehicle.positionZ - 10;
  orchestrator.missionState.projectiles.length = 0;
  vehicle.machineGunCooldownRemainingSeconds = 0;
  vehicle.explosiveCooldownRemainingSeconds = 9.0;

  orchestrator.stepSimulation(createDriveInput(), 0.02);
  const machineGunBullets = orchestrator.missionState.projectiles.filter(
    projectile => projectile.faction === 'player' && projectile.kind === 'machine_gun',
  );
  assert.equal(machineGunBullets.length, 2, '装备 1 层联装重机枪后单次开火应射出 2 发平行曳光弹');

  // 验证选择“719 复合应急装甲”提升最大装甲并回复血量（+35 上限，+45 现场抢修）。
  const previousMaximumHitPoints = vehicle.maximumHitPoints;
  vehicle.hitPoints = 50;
  orchestrator.missionState.phase = 'choosing_upgrade';
  const appliedArmor = orchestrator.chooseTacticalUpgrade('composite_armor_plate');
  assert.equal(appliedArmor, true);
  assert.equal(vehicle.maximumHitPoints, previousMaximumHitPoints + 35);
  assert.equal(vehicle.hitPoints, 95);
});

test('第四与第五战区加载及战绩持久化：平川地铁枢纽与长安钢铁外环可完整装配，战绩单调保存', () => {
  assert.equal(LEVEL_COUNT, 5, '正式战区总数应扩展至 5 关');
  const meshFactory = new MeshFactory();

  for (const [levelIndex, expectedId] of [
    [3, 'pingchuan_metro_hub'],
    [4, 'changan_steel_ring'],
  ]) {
    const orchestrator = new GameOrchestrator({
      silentLogs: true,
      initialLevelIndex: levelIndex,
    });
    const missionState = orchestrator.missionState;
    assert.equal(missionState.levelDefinition.id, expectedId);
    assert.ok(missionState.prisonCamps.length >= 4, `${expectedId} 应包含至少 4 座拘押所`);
    assert.ok(
      missionState.enemies.some(enemy => enemy.behavior === 'fortress_boss'),
      `${expectedId} 应包含关底 BOSS`,
    );
    const terrainGroup = meshFactory.createBattlefieldTerrain(missionState.levelDefinition);
    assert.ok(terrainGroup.children.length > 5, `${expectedId} 地形网格应无错装配`);
  }

  const storage = new ProgressStorage();
  const afterVictory = storage.recordMissionResult({
    score: 2450,
    levelId: 'qingyan_blockade',
    victory: true,
  });
  assert.equal(afterVictory.bestScore, 2450);
  assert.ok(afterVictory.clearedLevelIds.includes('qingyan_blockade'));

  const afterLowerDefeat = storage.recordMissionResult({
    score: 900,
    levelId: 'pingchuan_metro_hub',
    victory: false,
  });
  assert.equal(afterLowerDefeat.bestScore, 2450, '较低分战败不应覆盖最高战功纪录');
  assert.equal(
    afterLowerDefeat.clearedLevelIds.includes('pingchuan_metro_hub'),
    false,
    '战败战区不应记入已解放战区清单',
  );
});

test('v0.1.0.0 基地三线改装、能量核心负重与双层护甲：外挂装甲板优先承伤，应急续命核心生效', () => {
  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });

  const beforeGarage = orchestrator.getGarageSnapshot();
  assert.equal(beforeGarage.alloy, 120);
  assert.equal(beforeGarage.equippedCore.id, 'liquid_fuel_core');
  assert.equal(beforeGarage.equippedCore.fuelNameZh, '固态燃料块');

  // 升级基地装备线“外挂装甲挂载架”与能量核心等级
  const armorUp = orchestrator.upgradeBaseItem('composite_armor_rack');
  assert.equal(armorUp.upgraded, true);
  assert.equal(armorUp.newLevel, 1);

  const coreUp = orchestrator.upgradeEquippedEnergyCore();
  assert.equal(coreUp.upgraded, true);
  assert.equal(coreUp.newLevel, 2);

  const afterGarage = orchestrator.getGarageSnapshot();
  assert.ok(
    afterGarage.loadPreview.capacityTons > beforeGarage.loadPreview.capacityTons,
    '升级能量核心应直接提高总负重上限（吨）',
  );

  // 验证《重装机兵》双层防御：先扣外挂装甲板，装甲板归零后再扣车体耐久
  orchestrator.startMission();
  const vehicle = orchestrator.missionState.vehicle;
  const initialPlates = vehicle.armorPlates;
  const initialHull = vehicle.hitPoints;
  assert.equal(initialPlates, 85, '初始 60 + 1 级外挂装甲挂载架 25 应等于 85');

  orchestrator.processCollectedEvents([
    { kind: 'player_hit_requested', damage: 30, positionX: 0, positionZ: 0 },
  ]);
  assert.equal(vehicle.armorPlates, 55, '30 点伤害应全部由外挂装甲板吸收');
  assert.equal(vehicle.hitPoints, initialHull, '外挂装甲板未归零前车体本体耐久不应扣减');

  vehicle.invulnerableRemainingSeconds = 0;
  vehicle.emergencyRevivesRemaining = 1;
  orchestrator.processCollectedEvents([
    { kind: 'player_hit_requested', damage: 999, positionX: 0, positionZ: 0 },
  ]);
  assert.equal(orchestrator.missionState.phase, 'playing', '持有应急续命核心时濒死应触发保命复活');
  assert.ok(vehicle.hitPoints > 0 && vehicle.emergencyRevivesRemaining === 0);
});

test('v0.1.0.0 零弹窗 8 房肉鸽闭环：清房落地 3 选 1 底座防误触拾取 → 开北侧 3 闸门 → 跨房切入与结算带回', () => {
  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });
  assert.equal(orchestrator.runState.currentRoomNumber, 1);
  assert.equal(orchestrator.runState.totalRooms, 8);
  orchestrator.startMission();

  // 清空第 1 房全部敌军 → 自动在地面空投 3 座实体强化底座（绝不暂停弹框）
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }
  orchestrator.stepSimulation(createDriveInput(), 0.02);
  assert.equal(orchestrator.missionState.phase, 'playing', 'Roguelite 清房应保持 playing 零弹窗');
  assert.equal(orchestrator.missionState.groundPedestals.length, 3, '地面应空投 3 座强化底座');

  // 将车开到第 1 座底座正上方：前 0.5 秒处于落地保护期，不应误触拾取
  const firstPedestal = orchestrator.missionState.groundPedestals[0];
  const vehicle = orchestrator.missionState.vehicle;
  vehicle.positionX = firstPedestal.positionX;
  vehicle.positionZ = firstPedestal.positionZ;

  for (let stepIndex = 0; stepIndex < 20; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  assert.equal(firstPedestal.consumed, false, '0.6s 落地展开保护期内不应被漂移误触拾取');

  // 保护期结束并悬停满 0.35s 确认圈后：自动吸收强化并开启北侧 3 道战区闸门
  for (let stepIndex = 0; stepIndex < 45; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  assert.equal(firstPedestal.consumed, true, '悬停读条满后应自动拾取该强化底座');
  assert.equal(orchestrator.missionState.routeGates.length, 3, '拾取后北侧应开启 3 道路线闸门');

  // 开车驶入第 2 道闸门 → 无缝切入房间 2 并保留已获得强化
  const chosenGate = orchestrator.missionState.routeGates[1];
  vehicle.positionX = chosenGate.positionX;
  vehicle.positionZ = chosenGate.positionZ;
  orchestrator.stepSimulation(createDriveInput(), 0.02);

  assert.equal(orchestrator.runState.currentRoomNumber, 2, '驶入北侧闸门应直接切入房间 2');
  assert.equal(orchestrator.missionState.phase, 'playing');
  assert.ok(
    Object.keys(orchestrator.missionState.vehicle.upgradeStacks).length >= 1,
    '跨房推进应保留已拾取的强化构筑',
  );
});

test('v0.1.0.0 大炮/近战互斥槽与生存优先追踪导弹：近战电锯撞击伤敌，导弹锁定最高危目标', () => {
  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });
  orchestrator.setPrimaryHeavySlot('melee');
  orchestrator.startMission();

  const vehicle = orchestrator.missionState.vehicle;
  assert.equal(vehicle.primaryHeavySlot, 'melee');
  const enemy = orchestrator.missionState.enemies[0];
  const initialEnemyHitPoints = enemy.hitPoints;
  vehicle.positionX = enemy.positionX;
  vehicle.positionZ = enemy.positionZ + 1.0;
  vehicle.velocityZ = -12;

  const events = orchestrator.stepSimulation(createDriveInput({ moveZ: -1 }), 0.02);
  assert.ok(
    events.some(eventItem => eventItem.kind === 'melee_ram_impact'),
    '装配近战冲撞槽后高速贴身应触发电锯冲撞伤害',
  );
  assert.ok(enemy.hitPoints < initialEnemyHitPoints || enemy.destroyed);

  // 测试导弹生存优先索敌：部署固定炮台（高危）与普通猎犬，验证导弹必锁炮台并一次发射 3 发追踪弹
  orchestrator.setPrimaryHeavySlot('cannon');
  orchestrator.resetMission('playing');
  const bossOrTurret = orchestrator.missionState.enemies[0];
  bossOrTurret.behavior = 'fortress_boss';
  bossOrTurret.nameZh = '高危原型抹杀者';
  bossOrTurret.positionX = 0;
  bossOrTurret.positionZ = orchestrator.missionState.vehicle.positionZ - 20;

  const fired = orchestrator.triggerMissileSalvo();
  assert.equal(fired, true, '手动触发导弹大招应成功发射');
  const homingMissiles = orchestrator.missionState.projectiles.filter(
    projectile => projectile.kind === 'homing_missile',
  );
  assert.equal(homingMissiles.length, 3, '单次导弹齐射应射出 3 发追踪导弹');
  assert.equal(homingMissiles[0].targetEnemyId, bossOrTurret.id, '追踪导弹应严格锁定最高危敌军');
});

test('v0.1.1.0 四大派系双系联动：《弹雨榴弹协同》解锁并在第 6 枪自动附带微型榴弹', () => {
  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });
  orchestrator.startMission();

  // 叠加 2 层火控 + 2 层爆破，触发火控×爆破双系传奇卡解锁
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'twin_machine_gun', 0);
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'vulcan_overclock', 0);
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'rapid_explosive_loader', 0);
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'high_explosive_warhead', 0);

  const rolled = orchestrator.tacticalUpgradeSystem.rollUpgradeChoices(orchestrator.missionState, {
    preferredFaction: 'fire_control',
    rarityTier: 1,
  });
  assert.equal(rolled[0].id, 'duo_bullet_grenade', '凑齐火控与爆破各 2 层后应优先刷出双系联动《弹雨榴弹协同》');
  assert.equal(rolled[0].isDuo, true);

  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'duo_bullet_grenade', 2);
  const vehicle = orchestrator.missionState.vehicle;
  const target = orchestrator.missionState.enemies[0];
  target.hitPoints = 500;
  target.positionX = vehicle.positionX;
  target.positionZ = vehicle.positionZ - 12;

  orchestrator.missionState.projectiles.length = 0;
  vehicle.machineGunShotsFiredCount = 5;
  vehicle.machineGunCooldownRemainingSeconds = 0;
  vehicle.explosiveCooldownRemainingSeconds = 9.0;

  orchestrator.stepSimulation(createDriveInput(), 0.02);
  const bonusGrenades = orchestrator.missionState.projectiles.filter(
    projectile => projectile.faction === 'player' && projectile.kind === 'explosive',
  );
  assert.equal(bonusGrenades.length, 1, '《弹雨榴弹协同》第 6 次机枪齐射应自动附带 1 枚微型破甲榴弹');
});

test('v0.1.1.0 四大章节递进、断点续打与第 3 款战车租用/成就解锁', () => {
  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });
  orchestrator.startMission();

  // 清房 → 选地面底座 → 进闸门切入第 2 房，验证自动写入断点并可恢复
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }
  orchestrator.stepSimulation(createDriveInput(), 0.02);
  const pedestal = orchestrator.missionState.groundPedestals[0];
  orchestrator.missionState.vehicle.positionX = pedestal.positionX;
  orchestrator.missionState.vehicle.positionZ = pedestal.positionZ;
  for (let stepIndex = 0; stepIndex < 65; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  const gate = orchestrator.missionState.routeGates[0];
  orchestrator.missionState.vehicle.positionX = gate.positionX;
  orchestrator.missionState.vehicle.positionZ = gate.positionZ;
  orchestrator.stepSimulation(createDriveInput(), 0.02);

  const checkpoint = orchestrator.getGarageSnapshot().checkpointSummary;
  assert.ok(checkpoint && checkpoint.roomNumber === 2, '进入第 2 房后应自动写入断点存档');
  const resumed = orchestrator.resumeRunFromCheckpoint();
  assert.equal(resumed, true);
  assert.equal(orchestrator.runState.currentRoomNumber, 2);

  // 验证进入第二章（白河断桥）
  const enteredChapterTwo = orchestrator.continueToNextRogueliteChapter();
  assert.equal(enteredChapterTwo, true);
  assert.equal(orchestrator.runState.chapterIndex, 1);
  assert.equal(orchestrator.runState.chapterNameZh, '第二章：白河断桥');
  assert.equal(orchestrator.missionState.levelDefinition.chapterBossNameZh, '白河重装渡河堡垒 BHL-MK2');

  // 验证第 3 款新车：租用扣 35% 合金税 + 累计救人达 12 人自动成就解锁
  orchestrator.rentAndSelectVehicle('agency_blitz_interceptor');
  assert.equal(orchestrator.baseGarageSystem.isVehicleOwned('agency_blitz_interceptor'), false);
  const settlement = orchestrator.baseGarageSystem.commitRunRewards({
    alloyEarned: 100,
    fuelEarned: 4,
    rescuedCount: 12,
    chapterCleared: false,
  });
  assert.equal(settlement.rentalTaxAlloy, 35, '租用高阶战车结算应扣除 35% 合金税');
  assert.equal(settlement.netAlloy, 65);
  assert.ok(
    settlement.newlyUnlockedVehicles.includes('719-烈风冲撞突击车'),
    '累计营救达 12 人应通过成就自动永久解锁第 3 款突击车',
  );
  assert.equal(orchestrator.baseGarageSystem.isVehicleOwned('agency_blitz_interceptor'), true);
});

test('v0.1.1.1 关底 BOSS 硬度与二阶段校验：成型战车全力输出下 BOSS 至少撑住 10 秒以上', () => {
  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });
  // 直接切入第 1 章第 8 房关底 BOSS 战，给玩家配上典型的中后期强力构筑（双联机枪 + 钨芯弹 + 高能破甲 + 2 级重炮）
  orchestrator.runState.currentRoomNumber = 7;
  orchestrator.transitionToNextRogueliteRoom({
    routeId: 'boss_symmetry',
    templateId: 'boss_symmetry',
    titleZh: '天启要塞核心',
    badgeZh: '关底 BOSS 决战',
    rewardFaction: null,
    accentColor: '#ff4f4f',
    alloyBonus: 90,
    rarityShift: 2,
  });

  const vehicle = orchestrator.missionState.vehicle;
  vehicle.explosiveWeaponLevel = 2;
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'twin_machine_gun', 1);
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'tungsten_ap_rounds', 1);
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'high_explosive_warhead', 1);
  orchestrator.tacticalUpgradeSystem.applyUpgradeChoice(orchestrator.missionState, 'rapid_explosive_loader', 1);

  const bossEntity = orchestrator.missionState.enemies.find(
    enemy => enemy.behavior === 'fortress_boss',
  );
  assert.ok(bossEntity && bossEntity.maximumHitPoints >= 2500, '第 8 房 BOSS 应具备足够高血量基线');

  // 停在最佳火力射程内持续集火 10 秒，期间再打 2 轮追踪导弹齐射（玩家设为无敌以纯测 BOSS 承伤时长）
  vehicle.positionX = bossEntity.positionX;
  vehicle.positionZ = bossEntity.positionZ + 14;
  let elapsedSeconds = 0;

  for (let stepIndex = 0; stepIndex < 500; stepIndex += 1) {
    vehicle.invulnerableRemainingSeconds = 1.0;
    if (stepIndex === 50 || stepIndex === 220) {
      orchestrator.triggerMissileSalvo();
    }
    orchestrator.stepSimulation(createDriveInput(), 0.02);
    elapsedSeconds += 0.02;
  }

  assert.equal(
    bossEntity.destroyed,
    false,
    `成型玩家全力输出含 2 轮导弹齐射满 ${elapsedSeconds.toFixed(1)} 秒后，BOSS 仍应存活（当前剩余血量 ${bossEntity.hitPoints}/${bossEntity.maximumHitPoints}）`,
  );
  assert.ok(
    bossEntity.hitPoints < bossEntity.maximumHitPoints * 0.75,
    '10 秒持续集火应对 BOSS 造成可观有效伤害，不能刮痧无感',
  );
});

test('v0.1.2.0 精英房残破战车缴获修复、生物细胞培育自愈与三总线混音设置', () => {
  assert.equal(VEHICLE_CATALOG.length, 5, 'vehicles.csv 应编译出 5 款差异化 719 载具');

  const orchestrator = new GameOrchestrator({
    silentLogs: true,
    gameMode: 'roguelite',
    ignoreStorage: true,
  });

  // 1. 推进至精英赏金防线并清剿，验证缴获残破战车《719-劫掠重型炮艇车》与粘结细胞
  orchestrator.transitionToNextRogueliteRoom({
    routeId: 'elite_bunker',
    templateId: 'elite_bunker',
    titleZh: '精英赏金防线',
    badgeZh: '高合金·精良+',
    rewardFaction: 'iron_ram',
    accentColor: '#b96cff',
    alloyBonus: 44,
    rarityShift: 1,
  });
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }
  orchestrator.stepSimulation(createDriveInput(), 0.02);
  assert.ok(
    orchestrator.runState.capturedWreckIds.includes('agency_wreck_juggernaut'),
    '肃清精英赏金防线应缴获残破精英战车',
  );

  // 结算带回基地并补足合金修复残车
  orchestrator.finishMission('victory');
  orchestrator.baseGarageSystem.profile.alloy = 800;
  const repairResult = orchestrator.repairWreckedVehicle('agency_wreck_juggernaut');
  assert.equal(repairResult.repaired, true, '带回残车后消耗合金应成功修复入库');
  assert.equal(orchestrator.baseGarageSystem.isVehicleOwned('agency_wreck_juggernaut'), true);

  // 2. 集齐 6 枚粘结细胞培育唯一生物科技战车，并验证战中持续自动再生耐久与外挂装甲板
  orchestrator.baseGarageSystem.profile.bioCells = 6;
  const breedResult = orchestrator.breedBioVehicle('agency_bio_leviathan');
  assert.equal(breedResult.bred, true, '消耗 6 枚粘结细胞与合金应培育出唯一生物战车');
  orchestrator.resetMission('playing');
  const bioVehicle = orchestrator.missionState.vehicle;
  assert.equal(bioVehicle.profile.id, 'agency_bio_leviathan');
  bioVehicle.hitPoints = 100;
  bioVehicle.armorPlates = 20;
  for (const enemy of orchestrator.missionState.enemies) {
    enemy.destroyed = true;
  }
  for (let stepIndex = 0; stepIndex < 50; stepIndex += 1) {
    orchestrator.stepSimulation(createDriveInput(), 0.02);
  }
  assert.ok(bioVehicle.hitPoints > 102, '生物战车在战中应持续自动再生车体耐久');
  assert.ok(bioVehicle.armorPlates > 22, '生物战车在战中应持续自动再生外挂装甲板');

  // 3. 验证 FTCommonTools/audio-mixer 三总线混音音量设置与静音切换
  const audio = new AudioSynthesizer({ ignoreStorage: true });
  const updated = audio.setVolumeSettings({ master: 0.6, music: 0.5, effects: 0.75 });
  assert.equal(updated.master, 0.6);
  assert.equal(updated.music, 0.5);
  assert.equal(updated.effects, 0.75);
  assert.equal(audio.toggleMute(), true);
});
