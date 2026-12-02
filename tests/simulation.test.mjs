/**
 * 《废土要塞》核心模拟逻辑单元测试（v0.0.4.0：纯驾驶 + 双武器自动索敌 + 三选一战术强化 + 5 战区）。
 * 原因：验证编排器、纯移动驾驶、双武器自动索敌与冷却节拍、营救撤离闭环、三选一强化、5 战区加载、战绩持久化与 3D 模型构建。
 * 用法：node --test tests/simulation.test.mjs
 */
import assert from 'node:assert/strict';
import test from 'node:test';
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
  assert.equal(UPGRADE_CATALOG.length, 6, 'upgrades.csv 应编译出 6 张战术强化卡');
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
