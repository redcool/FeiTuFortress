/**
 * 《废土要塞》核心模拟逻辑单元测试（v0.0.1.1：纯驾驶 + 双武器自动索敌冷却射击）。
 * 原因：验证编排器、纯移动驾驶、双武器自动索敌与冷却节拍、营救撤离闭环、BOSS 胜负及 3D 模型构建。
 * 用法：node --test tests/simulation.test.mjs
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GameOrchestrator } from '../src/core/GameOrchestrator.js';
import { BattlefieldEffects } from '../src/render/BattlefieldEffects.js';
import { MeshFactory } from '../src/render/MeshFactory.js';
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
