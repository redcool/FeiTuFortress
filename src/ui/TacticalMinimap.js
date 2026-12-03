/**
 * 战区微缩战术雷达（Canvas 2D 独立模块）。
 * 原因：俯视角 3D 战场纵深超过 150~216 米，雷达小地图让玩家一眼掌握
 *       剩余拘押所、719 撤离坪、天启敌群与北端 BOSS 的相对方位。
 */
export class TacticalMinimap {
  /**
   * 绑定雷达画布元素。
   * @param {HTMLCanvasElement | null} canvasElement - 雷达画布。
   */
  constructor(canvasElement) {
    this.canvasElement = canvasElement;
    this.context = canvasElement ? canvasElement.getContext('2d') : null;
  }

  /**
   * 按当前战局状态重绘微缩雷达。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  renderMinimap(missionState) {
    if (!this.canvasElement || !this.context) {
      return;
    }
    const context = this.context;
    const width = this.canvasElement.width;
    const height = this.canvasElement.height;
    const levelWidth = missionState.levelDefinition.width;
    const levelLength = missionState.levelDefinition.length;
    const padding = 8;
    const innerWidth = width - padding * 2;
    const innerHeight = height - padding * 2;

    const mapWorldX = worldX => padding + ((worldX + levelWidth * 0.5) / levelWidth) * innerWidth;
    const mapWorldZ = worldZ => padding + ((worldZ + levelLength) / levelLength) * innerHeight;

    // 背景与扫描格线
    context.clearRect(0, 0, width, height);
    context.fillStyle = 'rgba(13, 19, 27, 0.84)';
    context.fillRect(0, 0, width, height);

    context.strokeStyle = 'rgba(143, 211, 255, 0.16)';
    context.lineWidth = 1;
    for (let index = 1; index < 4; index += 1) {
      const lineY = (height / 4) * index;
      context.beginPath();
      context.moveTo(padding, lineY);
      context.lineTo(width - padding, lineY);
      context.stroke();
    }

    // 中央干道提示线
    context.fillStyle = 'rgba(196, 178, 138, 0.16)';
    const roadHalfWidth = ((missionState.levelDefinition.roadWidth / levelWidth) * innerWidth) * 0.5;
    context.fillRect(width * 0.5 - roadHalfWidth, padding, roadHalfWidth * 2, innerHeight);

    // 719 撤离坪（暖绿/金圈）
    for (const pad of missionState.extractionPads) {
      const pointX = mapWorldX(pad.positionX);
      const pointY = mapWorldZ(pad.positionZ);
      context.strokeStyle = '#6be6a3';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(pointX, pointY, 4.5, 0, Math.PI * 2);
      context.stroke();
    }

    // 未毁拘押所（闪烁琥珀块，含队长标深红框）
    const pulseAlpha = 0.65 + Math.sin(missionState.elapsedSeconds * 7) * 0.35;
    for (const prisonCamp of missionState.prisonCamps) {
      if (prisonCamp.destroyed) {
        continue;
      }
      const pointX = mapWorldX(prisonCamp.positionX);
      const pointY = mapWorldZ(prisonCamp.positionZ);
      context.fillStyle = prisonCamp.includesCaptain
        ? `rgba(255, 82, 82, ${pulseAlpha.toFixed(2)})`
        : `rgba(245, 196, 81, ${pulseAlpha.toFixed(2)})`;
      context.fillRect(pointX - 3.5, pointY - 3.5, 7, 7);
    }

    // 地面等待救援的幸存者
    context.fillStyle = '#fff3b0';
    for (const survivor of missionState.survivors) {
      context.fillRect(mapWorldX(survivor.positionX) - 1.5, mapWorldZ(survivor.positionZ) - 1.5, 3, 3);
    }

    // 天启敌军与关底 BOSS
    for (const enemy of missionState.enemies) {
      if (enemy.destroyed) {
        continue;
      }
      const pointX = mapWorldX(enemy.positionX);
      const pointY = mapWorldZ(enemy.positionZ);
      if (enemy.behavior === 'fortress_boss') {
        context.fillStyle = '#ff3b3b';
        context.beginPath();
        context.moveTo(pointX, pointY - 6);
        context.lineTo(pointX + 6, pointY);
        context.lineTo(pointX, pointY + 6);
        context.lineTo(pointX - 6, pointY);
        context.closePath();
        context.fill();
      } else {
        context.fillStyle = enemy.behavior === 'turret' ? '#ff8b4a' : '#e84855';
        context.beginPath();
        context.arc(pointX, pointY, enemy.behavior === 'turret' ? 3 : 2, 0, Math.PI * 2);
        context.fill();
      }
    }

    // 地面 3 选 1 强化底座（青蓝高亮圆点）
    for (const pedestal of missionState.groundPedestals ?? []) {
      if (pedestal.consumed) {
        continue;
      }
      context.fillStyle = pedestal.accentColor || '#63d2ff';
      context.beginPath();
      context.arc(mapWorldX(pedestal.positionX), mapWorldZ(pedestal.positionZ), 4, 0, Math.PI * 2);
      context.fill();
    }

    // 北侧待选战区闸门（顶部高亮横条）
    for (const gate of missionState.routeGates ?? []) {
      if (!gate.active) {
        continue;
      }
      context.fillStyle = gate.accentColor || '#56c2ff';
      context.fillRect(mapWorldX(gate.positionX) - 5, mapWorldZ(gate.positionZ) - 2.5, 10, 5);
    }

    // 玩家 719 载具（亮白箭头）
    const vehicle = missionState.vehicle;
    const playerX = mapWorldX(vehicle.positionX);
    const playerY = mapWorldZ(vehicle.positionZ);
    context.save();
    context.translate(playerX, playerY);
    context.rotate(-vehicle.headingRadians);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.moveTo(0, -5);
    context.lineTo(4, 4);
    context.lineTo(0, 2);
    context.lineTo(-4, 4);
    context.closePath();
    context.fill();
    context.restore();
  }
}
