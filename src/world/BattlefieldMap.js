/**
 * 战区地图与碰撞解析器。
 * 原因：集中负责地图边界裁切、矩形掩体与圆形载具/单位的碰撞推出，避免各模块重复写几何逻辑。
 */
export class BattlefieldMap {
  /**
   * 将圆形实体限制在战区边界内，并推出与静态障碍物及未毁拘押所的重叠。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {number} positionX - 期望横坐标。
   * @param {number} positionZ - 期望纵坐标。
   * @param {number} entityRadius - 实体碰撞半径。
   * @returns {{ positionX: number, positionZ: number, collided: boolean }} 解析后的合法位置。
   */
  resolveCircleMovement(missionState, positionX, positionZ, entityRadius) {
    const halfWidth = missionState.levelDefinition.width * 0.5 - entityRadius - 0.5;
    const southLimit = -entityRadius - 0.5;
    const northLimit = -missionState.levelDefinition.length + entityRadius + 0.5;

    let resolvedX = this.clampValue(positionX, -halfWidth, halfWidth);
    let resolvedZ = this.clampValue(positionZ, northLimit, southLimit);
    let collided = resolvedX !== positionX || resolvedZ !== positionZ;

    for (const obstacle of missionState.obstacles) {
      const pushed = this.pushCircleOutOfBox(
        resolvedX,
        resolvedZ,
        entityRadius,
        obstacle.positionX,
        obstacle.positionZ,
        obstacle.width * 0.5,
        obstacle.depth * 0.5,
      );
      if (pushed.collided) {
        resolvedX = pushed.positionX;
        resolvedZ = pushed.positionZ;
        collided = true;
      }
    }

    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const pushed = this.pushCircleOutOfBox(
        resolvedX,
        resolvedZ,
        entityRadius,
        prisonCamp.positionX,
        prisonCamp.positionZ,
        prisonCamp.width * 0.5,
        prisonCamp.depth * 0.5,
      );
      if (pushed.collided) {
        resolvedX = pushed.positionX;
        resolvedZ = pushed.positionZ;
        collided = true;
      }
    }

    return { positionX: resolvedX, positionZ: resolvedZ, collided };
  }

  /**
   * 检测直飞子弹是否撞击地图边界或静态障碍物。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {number} positionX - 弹体横坐标。
   * @param {number} positionZ - 弹体纵坐标。
   * @param {number} projectileRadius - 弹体半径。
   * @returns {boolean} 是否发生阻挡碰撞。
   */
  isPointBlockedByStaticGeometry(missionState, positionX, positionZ, projectileRadius) {
    const halfWidth = missionState.levelDefinition.width * 0.5;
    if (
      Math.abs(positionX) > halfWidth ||
      positionZ > 0 ||
      positionZ < -missionState.levelDefinition.length
    ) {
      return true;
    }

    for (const obstacle of missionState.obstacles) {
      const deltaX = Math.abs(positionX - obstacle.positionX);
      const deltaZ = Math.abs(positionZ - obstacle.positionZ);
      if (
        deltaX <= obstacle.width * 0.5 + projectileRadius &&
        deltaZ <= obstacle.depth * 0.5 + projectileRadius
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * 计算二维圆与轴对齐矩形的最小分离向量，用于顺滑贴墙滑动。
   * @param {number} circleX - 圆心横坐标。
   * @param {number} circleZ - 圆心纵坐标。
   * @param {number} radius - 圆半径。
   * @param {number} boxCenterX - 矩形中心横坐标。
   * @param {number} boxCenterZ - 矩形中心纵坐标。
   * @param {number} boxHalfWidth - 矩形半宽。
   * @param {number} boxHalfDepth - 矩形半深。
   * @returns {{ positionX: number, positionZ: number, collided: boolean }} 分离后坐标。
   */
  pushCircleOutOfBox(
    circleX,
    circleZ,
    radius,
    boxCenterX,
    boxCenterZ,
    boxHalfWidth,
    boxHalfDepth,
  ) {
    const nearestX = this.clampValue(circleX, boxCenterX - boxHalfWidth, boxCenterX + boxHalfWidth);
    const nearestZ = this.clampValue(circleZ, boxCenterZ - boxHalfDepth, boxCenterZ + boxHalfDepth);
    const offsetX = circleX - nearestX;
    const offsetZ = circleZ - nearestZ;
    const distanceSquared = offsetX * offsetX + offsetZ * offsetZ;

    if (distanceSquared >= radius * radius) {
      return { positionX: circleX, positionZ: circleZ, collided: false };
    }

    if (distanceSquared > 0.000001) {
      const distance = Math.sqrt(distanceSquared);
      const overlap = radius - distance;
      return {
        positionX: circleX + (offsetX / distance) * overlap,
        positionZ: circleZ + (offsetZ / distance) * overlap,
        collided: true,
      };
    }

    // 圆心完全落入矩形内部时，选择穿透最浅的轴向外推出。
    const penetrationX = boxHalfWidth - Math.abs(circleX - boxCenterX);
    const penetrationZ = boxHalfDepth - Math.abs(circleZ - boxCenterZ);
    if (penetrationX < penetrationZ) {
      const signX = circleX >= boxCenterX ? 1 : -1;
      return {
        positionX: boxCenterX + signX * (boxHalfWidth + radius),
        positionZ: circleZ,
        collided: true,
      };
    }
    const signZ = circleZ >= boxCenterZ ? 1 : -1;
    return {
      positionX: circleX,
      positionZ: boxCenterZ + signZ * (boxHalfDepth + radius),
      collided: true,
    };
  }

  /**
   * 限制数值位于给定上下界之间。
   * @param {number} value - 原始数值。
   * @param {number} minimumValue - 最小值。
   * @param {number} maximumValue - 最大值。
   * @returns {number} 裁剪后的数值。
   */
  clampValue(value, minimumValue, maximumValue) {
    return Math.max(minimumValue, Math.min(maximumValue, value));
  }
}
