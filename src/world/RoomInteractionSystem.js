/**
 * 房间内零弹窗地面实体交互系统。
 * 原因：实现“地面 3 选 1 强化底座（0.6s 展开防误触 + 0.35s 悬停确认拾取）”、
 *       “第 7 房战前整备站地面服务台”以及“北侧 3 道战区闸门开车驶入推进”。
 */
import { ROGUELITE_RULES } from '../generated/GameTuning.js';

const RARITY_STYLES = Object.freeze([
  { tier: 0, id: 'common', labelZh: '标准', colorHex: '#63d2ff' },
  { tier: 1, id: 'rare', labelZh: '精良', colorHex: '#c678ff' },
  { tier: 2, id: 'legendary', labelZh: '传奇', colorHex: '#ffd159' },
]);

export class RoomInteractionSystem {
  /**
   * 在房间中北部空投 3 座地面实体强化底座（横向错开，带落地展开保护时间）。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {Array<Record<string, any>>} upgradeCards - 3 张候选强化卡。
   * @param {number} [rarityTier] - 稀有度档位（0 标准 / 1 精良 / 2 传奇）。
   * @returns {Array<Record<string, any>>} 生成的底座列表。
   */
  spawnGroundUpgradePedestals(missionState, upgradeCards, rarityTier = 0) {
    const count = upgradeCards.length;
    const spacingX = 8.4;
    const baseZ = -missionState.levelDefinition.length * 0.56;
    const pedestals = upgradeCards.map((card, index) => {
      const cardRarityTier = card.isDuo ? 2 : (card.rarityTier ?? rarityTier);
      const rarity = RARITY_STYLES[Math.max(0, Math.min(RARITY_STYLES.length - 1, cardRarityTier))];
      const offsetX = (index - (count - 1) * 0.5) * spacingX;
      return {
        id: `pedestal_${missionState.serialCounter + index + 1}`,
        kind: 'upgrade',
        card,
        rarityId: rarity.id,
        rarityLabelZh: card.isDuo ? '双系传奇' : rarity.labelZh,
        accentColor: rarity.colorHex,
        titleZh: card.nameZh,
        shortBadgeZh: card.shortBadgeZh || card.tagZh,
        descriptionZh: card.descriptionZh,
        positionX: offsetX,
        positionZ: baseZ,
        radius: ROGUELITE_RULES.pedestalTriggerRadius,
        deployRemainingSeconds: ROGUELITE_RULES.pedestalDeploySeconds,
        deployDurationSeconds: ROGUELITE_RULES.pedestalDeploySeconds,
        confirmElapsedSeconds: 0,
        confirmRequiredSeconds: ROGUELITE_RULES.pedestalConfirmSeconds,
        consumed: false,
      };
    });
    missionState.serialCounter += count;
    missionState.groundPedestals = pedestals;
    return pedestals;
  }

  /**
   * 在第 7 房（719 战前整备站）布放 3 座实体服务台（合金补装甲 / 定向买强化 / 免费抢修）。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {Record<string, any> | null} featuredUpgradeCard - 本站可供合金购买的定向强化卡。
   * @returns {Array<Record<string, any>>} 服务台列表。
   */
  spawnDepotServicePads(missionState, featuredUpgradeCard) {
    const repairCost = ROGUELITE_RULES.depotRepairAlloyCost;
    const upgradeCost = ROGUELITE_RULES.depotUpgradeAlloyCost;
    const depotZ = -missionState.levelDefinition.length * 0.54;
    const pads = [
      {
        id: 'depot_repair_armor',
        kind: 'depot_repair',
        accentColor: '#4ad6ff',
        titleZh: '补满外挂装甲板',
        shortBadgeZh: `装甲拉满 · ${repairCost} 合金`,
        descriptionZh: '消耗本局/基地合金，将外挂装甲板与车体耐久快速修至满格。',
        alloyCost: repairCost,
        positionX: -10,
        positionZ: depotZ,
        radius: ROGUELITE_RULES.pedestalTriggerRadius + 0.4,
        deployRemainingSeconds: 0.3,
        deployDurationSeconds: 0.3,
        confirmElapsedSeconds: 0,
        confirmRequiredSeconds: ROGUELITE_RULES.pedestalConfirmSeconds,
        consumed: false,
      },
      {
        id: 'depot_free_supply',
        kind: 'depot_free_kit',
        accentColor: '#43d69c',
        titleZh: '719 战地应急包',
        shortBadgeZh: '免费：耐久+35% 导弹+1',
        descriptionZh: '免费领取前线应急维护并补充 1 次追踪导弹齐射。',
        alloyCost: 0,
        positionX: 0,
        positionZ: depotZ,
        radius: ROGUELITE_RULES.pedestalTriggerRadius + 0.4,
        deployRemainingSeconds: 0.3,
        deployDurationSeconds: 0.3,
        confirmElapsedSeconds: 0,
        confirmRequiredSeconds: ROGUELITE_RULES.pedestalConfirmSeconds,
        consumed: false,
      },
      {
        id: 'depot_buy_upgrade',
        kind: 'depot_buy_upgrade',
        card: featuredUpgradeCard,
        accentColor: '#ffd159',
        titleZh: featuredUpgradeCard ? featuredUpgradeCard.nameZh : '战地强化模组',
        shortBadgeZh: featuredUpgradeCard
          ? `${featuredUpgradeCard.shortBadgeZh} · ${upgradeCost} 合金`
          : `火力+15% · ${upgradeCost} 合金`,
        descriptionZh: featuredUpgradeCard?.descriptionZh ?? '强化战车核心武器模组。',
        alloyCost: upgradeCost,
        positionX: 10,
        positionZ: depotZ,
        radius: ROGUELITE_RULES.pedestalTriggerRadius + 0.4,
        deployRemainingSeconds: 0.3,
        deployDurationSeconds: 0.3,
        confirmElapsedSeconds: 0,
        confirmRequiredSeconds: ROGUELITE_RULES.pedestalConfirmSeconds,
        consumed: false,
      },
    ];
    missionState.groundPedestals = pads;
    return pads;
  }

  /**
   * 在房间北墙开启 1 道或 3 道战区路线闸门，玩家开车撞入即可无缝切换至下一房。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {Array<Record<string, any>>} routeChoices - 路线候选数组。
   * @returns {Array<Record<string, any>>} 生成的闸门列表。
   */
  openNorthernRouteGates(missionState, routeChoices) {
    const northGateZ = -missionState.levelDefinition.length + 5.2;
    const count = routeChoices.length;
    const spanX = count === 1 ? 0 : Math.min(13.5, missionState.levelDefinition.width * 0.24);
    const gates = routeChoices.map((route, index) => {
      const positionX = count === 1 ? 0 : (index - (count - 1) * 0.5) * spanX;
      return {
        id: `gate_${route.routeId}_${index}`,
        route,
        titleZh: route.titleZh,
        badgeZh: route.badgeZh,
        accentColor: route.accentColor,
        positionX,
        positionZ: northGateZ,
        radius: ROGUELITE_RULES.gateTriggerRadius,
        active: true,
      };
    });
    missionState.routeGates = gates;
    return gates;
  }

  /**
   * 推进地面强化底座的展开倒计时、悬停确认读条与北侧闸门的驶入触发检测。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {number} deltaSeconds - 步进时间（秒）。
   * @returns {Array<Record<string, any>>} 本步触发的领域事件。
   */
  updateRoomInteractions(missionState, deltaSeconds) {
    /** @type {Array<Record<string, any>>} */
    const events = [];
    const vehicle = missionState.vehicle;

    // 1. 地面 3 选 1 强化底座与第 7 房服务台（展开保护 + 0.35s 悬停防漂移误触）
    for (const pedestal of missionState.groundPedestals) {
      if (pedestal.consumed) {
        continue;
      }
      if (pedestal.deployRemainingSeconds > 0) {
        pedestal.deployRemainingSeconds = Math.max(0, pedestal.deployRemainingSeconds - deltaSeconds);
        continue;
      }
      const distance = Math.hypot(
        vehicle.positionX - pedestal.positionX,
        vehicle.positionZ - pedestal.positionZ,
      );
      if (distance <= pedestal.radius) {
        pedestal.confirmElapsedSeconds += deltaSeconds;
        if (pedestal.confirmElapsedSeconds >= pedestal.confirmRequiredSeconds) {
          pedestal.consumed = true;
          events.push({
            kind: pedestal.kind === 'upgrade' ? 'ground_upgrade_picked' : 'depot_pad_triggered',
            pedestal,
          });
          // 若是 3 选 1 底座，拾取 1 座后立即收起另外两座，防止重复触发。
          if (pedestal.kind === 'upgrade') {
            for (const other of missionState.groundPedestals) {
              other.consumed = true;
            }
          }
          break;
        }
      } else {
        pedestal.confirmElapsedSeconds = Math.max(0, pedestal.confirmElapsedSeconds - deltaSeconds * 2.0);
      }
    }

    // 2. 北侧战区闸门驶入触发
    for (const gate of missionState.routeGates) {
      if (!gate.active) {
        continue;
      }
      const distance = Math.hypot(
        vehicle.positionX - gate.positionX,
        vehicle.positionZ - gate.positionZ,
      );
      if (distance <= gate.radius) {
        gate.active = false;
        events.push({
          kind: 'route_gate_entered',
          route: gate.route,
        });
        break;
      }
    }

    return events;
  }
}
