/**
 * 天启猎杀机械与关底要塞 BOSS 行为系统。
 * 原因：按敌军行为类型独立调度追击、游走点射、巡逻脉冲、炮台瞄准与 BOSS 阶段机制。
 */
import { findEnemyDefinitionById } from '../generated/EnemyCatalog.js';

export class EnemySystem {
  /**
   * 推进所有存活敌军的激活判断、移动与攻击行为。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 固定时间步长（秒）。
   * @param {(positionX: number, positionZ: number, radius: number) => { positionX: number, positionZ: number, collided: boolean }} resolveMovement - 碰撞解析回调。
   * @returns {Array<Record<string, any>>} 本帧敌军产生的事件列表。
   */
  updateEnemies(missionState, deltaSeconds, resolveMovement) {
    /** @type {Array<Record<string, any>>} */
    const frameEvents = [];
    const vehicle = missionState.vehicle;
    const activeSnapshot = missionState.enemies.slice();

    for (const enemy of activeSnapshot) {
      if (enemy.destroyed) {
        continue;
      }
      enemy.hitFlashRemainingSeconds = Math.max(0, enemy.hitFlashRemainingSeconds - deltaSeconds);
      enemy.attackCooldownRemainingSeconds = Math.max(
        0,
        enemy.attackCooldownRemainingSeconds - deltaSeconds,
      );

      const offsetX = vehicle.positionX - enemy.positionX;
      const offsetZ = vehicle.positionZ - enemy.positionZ;
      const distanceToPlayer = Math.hypot(offsetX, offsetZ);

      if (!enemy.activated) {
        if (distanceToPlayer <= enemy.definition.activationDistance) {
          enemy.activated = true;
          if (enemy.behavior === 'fortress_boss') {
            frameEvents.push({
              kind: 'boss_activated',
              bossNameZh: enemy.nameZh,
              positionX: enemy.positionX,
              positionZ: enemy.positionZ,
            });
          }
        } else {
          continue;
        }
      }

      if (enemy.behavior === 'chaser') {
        this.updateChaserBehavior(
          missionState,
          enemy,
          offsetX,
          offsetZ,
          distanceToPlayer,
          deltaSeconds,
          resolveMovement,
          frameEvents,
        );
      } else if (enemy.behavior === 'skirmisher') {
        this.updateSkirmisherBehavior(
          missionState,
          enemy,
          offsetX,
          offsetZ,
          distanceToPlayer,
          deltaSeconds,
          resolveMovement,
        );
      } else if (enemy.behavior === 'patrol_pulse') {
        this.updatePatrolPulseBehavior(
          missionState,
          enemy,
          distanceToPlayer,
          deltaSeconds,
          resolveMovement,
        );
      } else if (enemy.behavior === 'turret') {
        this.updateTurretBehavior(missionState, enemy, offsetX, offsetZ, distanceToPlayer);
      } else if (enemy.behavior === 'fortress_boss') {
        this.updateFortressBossBehavior(
          missionState,
          enemy,
          offsetX,
          offsetZ,
          distanceToPlayer,
          deltaSeconds,
          resolveMovement,
          frameEvents,
        );
      }
    }

    return frameEvents;
  }

  /**
   * 钢牙猎犬行为：高速逼近载具并执行近战撞击撕咬。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 敌军实体。
   * @param {number} offsetX - 到玩家的 X 差值。
   * @param {number} offsetZ - 到玩家的 Z 差值。
   * @param {number} distanceToPlayer - 到玩家的距离。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Function} resolveMovement - 碰撞解析回调。
   * @param {Array<Record<string, any>>} frameEvents - 事件列表。
   * @returns {void}
   */
  updateChaserBehavior(
    missionState,
    enemy,
    offsetX,
    offsetZ,
    distanceToPlayer,
    deltaSeconds,
    resolveMovement,
    frameEvents,
  ) {
    if (distanceToPlayer > 0.1) {
      const directionX = offsetX / distanceToPlayer;
      const directionZ = offsetZ / distanceToPlayer;
      enemy.headingRadians = Math.atan2(-directionX, -directionZ);
      const step = enemy.definition.moveSpeed * deltaSeconds;
      const resolved = resolveMovement(
        enemy.positionX + directionX * step,
        enemy.positionZ + directionZ * step,
        enemy.collisionRadius,
      );
      enemy.positionX = resolved.positionX;
      enemy.positionZ = resolved.positionZ;
    }

    const contactRange =
      enemy.definition.attackRange + missionState.vehicle.profile.collisionRadius * 0.6;
    if (distanceToPlayer <= contactRange && enemy.attackCooldownRemainingSeconds <= 0) {
      enemy.attackCooldownRemainingSeconds = enemy.definition.attackCooldownSeconds;
      frameEvents.push({
        kind: 'player_hit_requested',
        damage: enemy.definition.contactDamage,
        positionX: enemy.positionX,
        positionZ: enemy.positionZ,
      });
    }
  }

  /**
   * 轻机枪猎头行为：维持中距离射击位置并周期发射扇形三连点射。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 敌军实体。
   * @param {number} offsetX - 到玩家的 X 差值。
   * @param {number} offsetZ - 到玩家的 Z 差值。
   * @param {number} distanceToPlayer - 距离。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Function} resolveMovement - 碰撞解析回调。
   * @returns {void}
   */
  updateSkirmisherBehavior(
    missionState,
    enemy,
    offsetX,
    offsetZ,
    distanceToPlayer,
    deltaSeconds,
    resolveMovement,
  ) {
    if (distanceToPlayer <= 0.1) {
      return;
    }
    const directionX = offsetX / distanceToPlayer;
    const directionZ = offsetZ / distanceToPlayer;
    enemy.headingRadians = Math.atan2(-directionX, -directionZ);

    let desiredMoveX = 0;
    let desiredMoveZ = 0;
    if (distanceToPlayer > enemy.definition.preferredDistance + 2.0) {
      desiredMoveX = directionX;
      desiredMoveZ = directionZ;
    } else if (distanceToPlayer < enemy.definition.preferredDistance - 3.0) {
      desiredMoveX = -directionX;
      desiredMoveZ = -directionZ;
    } else {
      // 在最佳射程内横向游走，增加枪战拉扯感。
      desiredMoveX = -directionZ * enemy.patrolDirection;
      desiredMoveZ = directionX * enemy.patrolDirection;
    }

    const step = enemy.definition.moveSpeed * deltaSeconds;
    const resolved = resolveMovement(
      enemy.positionX + desiredMoveX * step,
      enemy.positionZ + desiredMoveZ * step,
      enemy.collisionRadius,
    );
    enemy.positionX = resolved.positionX;
    enemy.positionZ = resolved.positionZ;
    if (resolved.collided) {
      enemy.patrolDirection *= -1;
    }

    if (distanceToPlayer <= enemy.definition.attackRange && enemy.attackCooldownRemainingSeconds <= 0) {
      enemy.attackCooldownRemainingSeconds = enemy.definition.attackCooldownSeconds;
      this.spawnFanProjectiles(
        missionState,
        enemy,
        Math.atan2(directionZ, directionX),
        enemy.definition.burstCount,
        enemy.definition.burstSpreadRadians,
      );
    }
  }

  /**
   * 雷达蜘蛛行为：沿东西向巡逻并周期释放四向十字脉冲弹。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 敌军实体。
   * @param {number} distanceToPlayer - 距离。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Function} resolveMovement - 碰撞解析回调。
   * @returns {void}
   */
  updatePatrolPulseBehavior(
    missionState,
    enemy,
    distanceToPlayer,
    deltaSeconds,
    resolveMovement,
  ) {
    const nextX = enemy.positionX + enemy.patrolDirection * enemy.definition.moveSpeed * deltaSeconds;
    const resolved = resolveMovement(nextX, enemy.positionZ, enemy.collisionRadius);
    enemy.positionX = resolved.positionX;
    enemy.positionZ = resolved.positionZ;

    const offsetFromOrigin = enemy.positionX - enemy.originPositionX;
    if (resolved.collided || Math.abs(offsetFromOrigin) >= enemy.definition.patrolHalfSpan) {
      enemy.patrolDirection *= -1;
    }
    enemy.headingRadians += deltaSeconds * 1.8;

    if (distanceToPlayer <= enemy.definition.attackRange && enemy.attackCooldownRemainingSeconds <= 0) {
      enemy.attackCooldownRemainingSeconds = enemy.definition.attackCooldownSeconds;
      const pulseCount = enemy.definition.pulseProjectileCount;
      for (let index = 0; index < pulseCount; index += 1) {
        const angle = enemy.headingRadians + (index / pulseCount) * Math.PI * 2;
        this.spawnSingleEnemyProjectile(missionState, enemy, Math.cos(angle), Math.sin(angle));
      }
    }
  }

  /**
   * 固定加农炮台与要塞副炮行为：原地旋转瞄准玩家并发射重炮弹。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 敌军实体。
   * @param {number} offsetX - 到玩家的 X 差值。
   * @param {number} offsetZ - 到玩家的 Z 差值。
   * @param {number} distanceToPlayer - 距离。
   * @returns {void}
   */
  updateTurretBehavior(missionState, enemy, offsetX, offsetZ, distanceToPlayer) {
    if (distanceToPlayer <= 0.1) {
      return;
    }
    const directionX = offsetX / distanceToPlayer;
    const directionZ = offsetZ / distanceToPlayer;
    enemy.headingRadians = Math.atan2(-directionX, -directionZ);

    if (distanceToPlayer <= enemy.definition.attackRange && enemy.attackCooldownRemainingSeconds <= 0) {
      enemy.attackCooldownRemainingSeconds = enemy.definition.attackCooldownSeconds;
      this.spawnSingleEnemyProjectile(missionState, enemy, directionX, directionZ);
    }
  }

  /**
   * 天启原型抹杀者 BOSS 行为：据点前横移巡航、扇形弹幕、低血狂暴与召唤钢牙猎犬。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - BOSS 实体。
   * @param {number} offsetX - 到玩家的 X 差值。
   * @param {number} offsetZ - 到玩家的 Z 差值。
   * @param {number} distanceToPlayer - 距离。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Function} resolveMovement - 碰撞解析回调。
   * @param {Array<Record<string, any>>} frameEvents - 事件列表。
   * @returns {void}
   */
  updateFortressBossBehavior(
    missionState,
    enemy,
    offsetX,
    offsetZ,
    distanceToPlayer,
    deltaSeconds,
    resolveMovement,
    frameEvents,
  ) {
    const enraged = enemy.hitPoints / enemy.maximumHitPoints <= enemy.definition.enragedHealthRatio;
    const speedMultiplier = enraged ? 1.38 : 1.0;

    // 首次跌破 50% 血量触发二阶段狂暴转阶段：释放 10 向环形弹幕并立即增援两只钢牙猎犬。
    if (enraged && !enemy.enragedTriggered) {
      enemy.enragedTriggered = true;
      frameEvents.push({
        kind: 'boss_enraged',
        bossNameZh: enemy.nameZh,
        positionX: enemy.positionX,
        positionZ: enemy.positionZ,
      });
      for (let ringIndex = 0; ringIndex < 10; ringIndex += 1) {
        const angle = (ringIndex / 10) * Math.PI * 2;
        this.spawnSingleEnemyProjectile(missionState, enemy, Math.cos(angle), Math.sin(angle));
      }
      this.summonSupportHound(missionState, enemy, frameEvents);
    }

    const nextX =
      enemy.positionX +
      enemy.patrolDirection * enemy.definition.moveSpeed * speedMultiplier * deltaSeconds;
    const resolved = resolveMovement(nextX, enemy.positionZ, enemy.collisionRadius);
    enemy.positionX = resolved.positionX;
    enemy.positionZ = resolved.positionZ;

    if (
      resolved.collided ||
      Math.abs(enemy.positionX - enemy.originPositionX) >= enemy.definition.patrolHalfSpan
    ) {
      enemy.patrolDirection *= -1;
    }

    if (distanceToPlayer > 0.1) {
      const directionX = offsetX / distanceToPlayer;
      const directionZ = offsetZ / distanceToPlayer;
      enemy.headingRadians = Math.atan2(-directionX, -directionZ);

      if (
        distanceToPlayer <= enemy.definition.attackRange &&
        enemy.attackCooldownRemainingSeconds <= 0
      ) {
        enemy.attackCooldownRemainingSeconds = enraged
          ? enemy.definition.enragedAttackCooldownSeconds
          : enemy.definition.attackCooldownSeconds;
        const projectileCount = enraged
          ? enemy.definition.enragedFanProjectileCount
          : enemy.definition.fanProjectileCount;
        this.spawnFanProjectiles(
          missionState,
          enemy,
          Math.atan2(directionZ, directionX),
          projectileCount,
          enemy.definition.fanSpreadRadians,
        );
      }
    }

    enemy.summonCooldownRemainingSeconds -= deltaSeconds;
    if (enemy.summonCooldownRemainingSeconds <= 0) {
      enemy.summonCooldownRemainingSeconds = enemy.definition.summonCooldownSeconds;
      this.summonSupportHound(missionState, enemy, frameEvents);
    }
  }

  /**
   * 向指定中心角发射均匀分布的扇形敌方弹幕。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 敌军实体。
   * @param {number} centerAngleRadians - 中心瞄准角（atan2(z, x)）。
   * @param {number} projectileCount - 弹丸数量。
   * @param {number} totalSpreadRadians - 总扇形张角。
   * @returns {void}
   */
  spawnFanProjectiles(
    missionState,
    enemy,
    centerAngleRadians,
    projectileCount,
    totalSpreadRadians,
  ) {
    if (projectileCount <= 1) {
      this.spawnSingleEnemyProjectile(
        missionState,
        enemy,
        Math.cos(centerAngleRadians),
        Math.sin(centerAngleRadians),
      );
      return;
    }
    for (let index = 0; index < projectileCount; index += 1) {
      const ratio = index / (projectileCount - 1) - 0.5;
      const angle = centerAngleRadians + ratio * totalSpreadRadians;
      this.spawnSingleEnemyProjectile(missionState, enemy, Math.cos(angle), Math.sin(angle));
    }
  }

  /**
   * 生成单枚敌军弹丸并加入全局弹体列表。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} enemy - 发射者。
   * @param {number} directionX - 发射 X 分量。
   * @param {number} directionZ - 发射 Z 分量。
   * @returns {void}
   */
  spawnSingleEnemyProjectile(missionState, enemy, directionX, directionZ) {
    const muzzleOffset = enemy.collisionRadius + 0.55;
    missionState.projectiles.push({
      id: ++missionState.serialCounter,
      faction: 'enemy',
      kind: 'enemy_shell',
      positionX: enemy.positionX + directionX * muzzleOffset,
      positionY: 1.0,
      positionZ: enemy.positionZ + directionZ * muzzleOffset,
      velocityX: directionX * enemy.definition.projectileSpeed,
      velocityZ: directionZ * enemy.definition.projectileSpeed,
      radius: enemy.definition.projectileRadius,
      damage: enemy.definition.projectileDamage,
      remainingDistance: enemy.definition.attackRange + 6,
      expired: false,
    });
  }

  /**
   * BOSS 在据点两侧召唤支援型钢牙猎犬（限制同时存活猎犬数，防止刷爆战场）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any>} bossEntity - BOSS 实体。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  summonSupportHound(missionState, bossEntity, frameEvents) {
    const activeHounds = missionState.enemies.filter(
      item => !item.destroyed && item.enemyTypeId === bossEntity.definition.summonEnemyId,
    ).length;
    if (activeHounds >= 3) {
      return;
    }
    const houndDefinition = findEnemyDefinitionById(bossEntity.definition.summonEnemyId);
    const sideOffset = bossEntity.patrolDirection * 5.0;
    missionState.enemies.push({
      id: `enemy_summon_${++missionState.serialCounter}`,
      enemyTypeId: houndDefinition.id,
      nameZh: houndDefinition.nameZh,
      behavior: houndDefinition.behavior,
      definition: houndDefinition,
      originPositionX: bossEntity.positionX + sideOffset,
      originPositionZ: bossEntity.positionZ + 4.5,
      positionX: bossEntity.positionX + sideOffset,
      positionZ: bossEntity.positionZ + 4.5,
      headingRadians: Math.PI,
      hitPoints: houndDefinition.maximumHitPoints,
      maximumHitPoints: houndDefinition.maximumHitPoints,
      collisionRadius: houndDefinition.collisionRadius,
      attackCooldownRemainingSeconds: 0.6,
      summonCooldownRemainingSeconds: 0,
      patrolDirection: 1,
      hitFlashRemainingSeconds: 0,
      activated: true,
      destroyed: false,
    });
    frameEvents.push({
      kind: 'boss_summoned_reinforcement',
      positionX: bossEntity.positionX + sideOffset,
      positionZ: bossEntity.positionZ + 4.5,
    });
  }
}
