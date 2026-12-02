/**
 * 战中 HUD 与整备/结算面板控制器。
 * 原因：专门负责 DOM 展示与交互按钮事件转发，不直接改动战局内部状态。
 */
import { WEAPON_RULES } from '../generated/GameTuning.js';
import { LEVEL_CATALOG } from '../generated/LevelCatalog.js';
import { VEHICLE_CATALOG } from '../generated/VehicleCatalog.js';
import { TacticalMinimap } from './TacticalMinimap.js';

export class HeadsUpDisplay {
  /**
   * 绑定页面全部 UI 元素并注册交互回调。
   * @param {{
   *   onSelectVehicle: (vehicleId: string) => void,
   *   onSelectLevel: (levelIndex: number) => void,
   *   onStartMission: () => void,
   *   onTogglePause: () => void,
   *   onRestartMission: () => void,
   *   onAdvanceNextLevel: () => void,
   *   onToggleMute: () => boolean,
   *   onChooseUpgrade: (upgradeId: string) => void
   * }} handlers - 由启动编排器注入的交互回调集合。
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.elements = {
      levelTitle: document.getElementById('hud-level-title'),
      armorFill: document.getElementById('hud-armor-fill'),
      armorValue: document.getElementById('hud-armor-value'),
      passengersValue: document.getElementById('hud-passengers-value'),
      rescuedValue: document.getElementById('hud-rescued-value'),
      weaponValue: document.getElementById('hud-weapon-value'),
      explosiveCooldownFill: document.getElementById('hud-explosive-fill'),
      scoreValue: document.getElementById('hud-score-value'),
      bestScoreValue: document.getElementById('hud-best-score'),
      bossBarContainer: document.getElementById('boss-bar-container'),
      bossName: document.getElementById('boss-name'),
      bossFill: document.getElementById('boss-fill'),
      banner: document.getElementById('mission-banner'),
      pauseButton: document.getElementById('button-pause'),
      muteButton: document.getElementById('button-mute'),
      overlay: document.getElementById('mission-overlay'),
      overlayEyebrow: document.getElementById('overlay-eyebrow'),
      overlayHeading: document.getElementById('overlay-heading'),
      overlayDescription: document.getElementById('overlay-description'),
      setupSelectors: document.getElementById('setup-selectors'),
      vehicleList: document.getElementById('vehicle-selector-list'),
      levelList: document.getElementById('level-selector-list'),
      summaryStats: document.getElementById('result-summary'),
      primaryAction: document.getElementById('button-primary-action'),
      secondaryAction: document.getElementById('button-secondary-action'),
      upgradeOverlay: document.getElementById('upgrade-overlay'),
      upgradeCardList: document.getElementById('upgrade-card-list'),
      floatingJoystick: document.getElementById('floating-joystick'),
      floatingJoystickKnob: document.getElementById('floating-joystick-knob'),
      minimapCanvas: /** @type {HTMLCanvasElement | null} */ (
        document.getElementById('tactical-minimap')
      ),
    };

    this.tacticalMinimap = new TacticalMinimap(this.elements.minimapCanvas);
    this.renderedPhase = '';
    this.renderedUpgradeSignature = '';
    this.buildVehicleSelectorButtons();
    this.buildLevelSelectorButtons();
    this.bindButtonActions();
    this.bindUpgradeHotkeys();
  }

  /**
   * 构建 719 载具选择卡片。
   * @returns {void}
   */
  buildVehicleSelectorButtons() {
    const container = this.elements.vehicleList;
    if (!container) {
      return;
    }
    container.innerHTML = '';
    for (const vehicleProfile of VEHICLE_CATALOG) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'selector-card';
      button.dataset.vehicleId = vehicleProfile.id;
      button.innerHTML = [
        `<span class="card-tag">${vehicleProfile.roleTagZh}</span>`,
        `<strong>${vehicleProfile.nameZh}</strong>`,
        `<p>${vehicleProfile.descriptionZh}</p>`,
        `<small>装甲 ${vehicleProfile.maximumHitPoints} · 载客 ${vehicleProfile.passengerCapacity} 人 · 速度 ${vehicleProfile.moveSpeed}</small>`,
      ].join('');
      button.addEventListener('click', () => {
        this.handlers.onSelectVehicle(vehicleProfile.id);
      });
      container.appendChild(button);
    }
  }

  /**
   * 构建战区选择按钮列表。
   * @returns {void}
   */
  buildLevelSelectorButtons() {
    const container = this.elements.levelList;
    if (!container) {
      return;
    }
    container.innerHTML = '';
    LEVEL_CATALOG.forEach((levelDefinition, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-pill';
      button.dataset.levelIndex = String(index);
      button.textContent = levelDefinition.nameZh;
      button.addEventListener('click', () => {
        this.handlers.onSelectLevel(index);
      });
      container.appendChild(button);
    });
  }

  /**
   * 绑定 HUD 顶部工具按钮与浮层操作按钮。
   * @returns {void}
   */
  bindButtonActions() {
    this.elements.pauseButton?.addEventListener('click', () => {
      this.handlers.onTogglePause();
    });

    this.elements.muteButton?.addEventListener('click', () => {
      const muted = this.handlers.onToggleMute();
      if (this.elements.muteButton) {
        this.elements.muteButton.textContent = muted ? '静音' : '音效开';
      }
    });

    this.elements.primaryAction?.addEventListener('click', () => {
      if (this.renderedPhase === 'victory') {
        this.handlers.onAdvanceNextLevel();
      } else if (this.renderedPhase === 'paused') {
        this.handlers.onTogglePause();
      } else {
        this.handlers.onStartMission();
      }
    });

    this.elements.secondaryAction?.addEventListener('click', () => {
      this.handlers.onRestartMission();
    });
  }

  /**
   * 绑定 1 / 2 / 3 数字快捷键，便于 PC 玩家秒选三选一战术强化卡。
   * @returns {void}
   */
  bindUpgradeHotkeys() {
    globalThis.addEventListener('keydown', keyboardEvent => {
      if (this.renderedPhase !== 'choosing_upgrade') {
        return;
      }
      const keyIndex = ['Digit1', 'Digit2', 'Digit3'].indexOf(keyboardEvent.code);
      if (keyIndex < 0) {
        return;
      }
      const buttons = this.elements.upgradeCardList?.querySelectorAll('.upgrade-choice-card');
      const targetButton = buttons?.[keyIndex];
      const upgradeId = targetButton?.getAttribute('data-upgrade-id');
      if (upgradeId) {
        this.handlers.onChooseUpgrade(upgradeId);
      }
    });
  }

  /**
   * 应用 FTCommonTools 读取到的刘海屏与底部指示条安全区内缩。
   * @param {{ top: number, right: number, bottom: number, left: number }} safeInsets - 安全区内缩（像素）。
   * @returns {void}
   */
  applySafeInsets(safeInsets) {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--safe-top', `${safeInsets.top}px`);
    rootStyle.setProperty('--safe-right', `${safeInsets.right}px`);
    rootStyle.setProperty('--safe-bottom', `${safeInsets.bottom}px`);
    rootStyle.setProperty('--safe-left', `${safeInsets.left}px`);
  }

  /**
   * 按当前战局状态、BOSS 信息与浮动摇杆状态刷新全部界面内容。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {Record<string, any> | null} bossSummary - 关底 BOSS 摘要。
   * @param {{ active: boolean, originX: number, originY: number, knobOffsetX: number, knobOffsetY: number }} [joystickVisual] - 浮动摇杆状态。
   * @returns {void}
   */
  renderHud(missionState, bossSummary, joystickVisual = null, progressSnapshot = null) {
    const vehicle = missionState.vehicle;
    const armorPercent = Math.max(
      0,
      Math.min(100, (vehicle.hitPoints / vehicle.maximumHitPoints) * 100),
    );
    const weaponProfile =
      WEAPON_RULES.explosiveLevels[vehicle.explosiveWeaponLevel - 1] ??
      WEAPON_RULES.explosiveLevels[0];
    const effectiveExplosiveCooldown =
      vehicle.profile.explosiveCooldownSeconds *
      (vehicle.tacticalModifiers?.explosiveCooldownMultiplier ?? 1.0);
    const explosiveCooldownPercent = Math.max(
      0,
      Math.min(
        100,
        (1 - vehicle.explosiveCooldownRemainingSeconds / Math.max(0.1, effectiveExplosiveCooldown)) *
          100,
      ),
    );

    if (this.elements.levelTitle) {
      this.elements.levelTitle.textContent = missionState.levelDefinition.nameZh;
    }
    if (this.elements.armorFill) {
      this.elements.armorFill.style.width = `${armorPercent.toFixed(1)}%`;
    }
    if (this.elements.armorValue) {
      this.elements.armorValue.textContent = `${Math.ceil(vehicle.hitPoints)} / ${vehicle.maximumHitPoints}`;
    }
    if (this.elements.passengersValue) {
      this.elements.passengersValue.textContent = `${vehicle.carriedSurvivors.length} / ${vehicle.profile.passengerCapacity}`;
    }
    if (this.elements.rescuedValue) {
      this.elements.rescuedValue.textContent = `${missionState.rescuedSurvivorsCount} / ${missionState.totalSurvivorsInLevel}`;
    }
    if (this.elements.weaponValue) {
      const tacticSuffix = vehicle.explosiveOvercharged
        ? ' · 过载就绪'
        : vehicle.isBracingStationary
          ? ' · 停驻蓄力'
          : '';
      this.elements.weaponValue.textContent = `Lv.${weaponProfile.level} ${weaponProfile.nameZh}${tacticSuffix}`;
    }
    if (this.elements.explosiveCooldownFill) {
      this.elements.explosiveCooldownFill.style.width = `${explosiveCooldownPercent.toFixed(1)}%`;
      this.elements.explosiveCooldownFill.classList.toggle(
        'overcharged',
        Boolean(vehicle.explosiveOvercharged),
      );
    }
    if (this.elements.scoreValue) {
      this.elements.scoreValue.textContent = String(missionState.score).padStart(5, '0');
    }
    if (this.elements.bestScoreValue && progressSnapshot) {
      this.elements.bestScoreValue.textContent = `最高纪录 ${String(Math.max(progressSnapshot.bestScore, missionState.score)).padStart(5, '0')}`;
    }

    this.tacticalMinimap.renderMinimap(missionState);
    this.updateBossHealthBar(bossSummary);
    this.updateMissionBanner(missionState);
    this.updateFloatingJoystick(missionState.phase === 'playing' ? joystickVisual : null);
    this.updateSelectionHighlight(
      vehicle.profile.id,
      missionState.levelIndex,
      progressSnapshot?.clearedLevelIds ?? [],
    );
    this.updateUpgradeModal(missionState);
    this.updateOverlayState(missionState);
  }

  /**
   * 更新全屏拖曳虚拟摇杆的位置与显隐（PC 鼠标拖动与手机触屏共用）。
   * @param {{ active: boolean, originX: number, originY: number, knobOffsetX: number, knobOffsetY: number } | null} joystickVisual - 摇杆显示状态。
   * @returns {void}
   */
  updateFloatingJoystick(joystickVisual) {
    const baseElement = this.elements.floatingJoystick;
    const knobElement = this.elements.floatingJoystickKnob;
    if (!baseElement || !knobElement) {
      return;
    }
    const visible = Boolean(joystickVisual && joystickVisual.active);
    baseElement.hidden = !visible;
    if (!visible || !joystickVisual) {
      return;
    }
    baseElement.style.left = `${joystickVisual.originX}px`;
    baseElement.style.top = `${joystickVisual.originY}px`;
    knobElement.style.transform = `translate(${joystickVisual.knobOffsetX.toFixed(1)}px, ${joystickVisual.knobOffsetY.toFixed(1)}px)`;
  }

  /**
   * 刷新关底 BOSS 血条显隐与进度。
   * @param {Record<string, any> | null} bossSummary - BOSS 摘要。
   * @returns {void}
   */
  updateBossHealthBar(bossSummary) {
    const container = this.elements.bossBarContainer;
    if (!container) {
      return;
    }
    const shouldShow = Boolean(bossSummary && bossSummary.activated && !bossSummary.destroyed);
    container.hidden = !shouldShow;
    if (!shouldShow || !bossSummary) {
      return;
    }
    if (this.elements.bossName) {
      this.elements.bossName.textContent = bossSummary.nameZh;
    }
    if (this.elements.bossFill) {
      const ratio = Math.max(0, (bossSummary.hitPoints / bossSummary.maximumHitPoints) * 100);
      this.elements.bossFill.style.width = `${ratio.toFixed(1)}%`;
    }
  }

  /**
   * 刷新顶部战况播报横幅。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  updateMissionBanner(missionState) {
    const banner = this.elements.banner;
    if (!banner) {
      return;
    }
    const visible =
      missionState.phase === 'playing' && missionState.pendingBannerRemainingSeconds > 0;
    banner.hidden = !visible;
    if (visible) {
      banner.textContent = missionState.pendingBannerText;
    }
  }

  /**
   * 渲染 719 空投三选一战术强化浮层。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  updateUpgradeModal(missionState) {
    const upgradeOverlay = this.elements.upgradeOverlay;
    const cardList = this.elements.upgradeCardList;
    if (!upgradeOverlay || !cardList) {
      return;
    }
    const isChoosing =
      missionState.phase === 'choosing_upgrade' &&
      Array.isArray(missionState.pendingUpgradeChoices) &&
      missionState.pendingUpgradeChoices.length > 0;
    upgradeOverlay.hidden = !isChoosing;
    if (!isChoosing) {
      this.renderedUpgradeSignature = '';
      return;
    }

    const signature = missionState.pendingUpgradeChoices
      .map(card => `${card.id}:${card.nextStackLevel}`)
      .join('|');
    if (signature === this.renderedUpgradeSignature) {
      return;
    }
    this.renderedUpgradeSignature = signature;

    cardList.innerHTML = '';
    missionState.pendingUpgradeChoices.forEach((card, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'upgrade-choice-card';
      button.dataset.upgradeId = card.id;
      button.innerHTML = [
        `<span class="card-tag">[${index + 1}] ${card.tagZh} · Lv.${card.nextStackLevel}/${card.maxStacks}</span>`,
        `<strong>${card.nameZh}</strong>`,
        `<p>${card.descriptionZh}</p>`,
      ].join('');
      button.addEventListener('click', () => {
        this.handlers.onChooseUpgrade(card.id);
      });
      cardList.appendChild(button);
    });
  }

  /**
   * 高亮当前选中的载具与战区按钮，并标记已解放战区。
   * @param {string} activeVehicleId - 选中载具编号。
   * @param {number} activeLevelIndex - 选中关卡索引。
   * @param {string[]} clearedLevelIds - 已解放战区编号数组。
   * @returns {void}
   */
  updateSelectionHighlight(activeVehicleId, activeLevelIndex, clearedLevelIds = []) {
    this.elements.vehicleList?.querySelectorAll('.selector-card').forEach(button => {
      const element = /** @type {HTMLElement} */ (button);
      element.classList.toggle('selected', element.dataset.vehicleId === activeVehicleId);
    });
    this.elements.levelList?.querySelectorAll('.level-pill').forEach(button => {
      const element = /** @type {HTMLElement} */ (button);
      const levelIndex = Number(element.dataset.levelIndex);
      const levelDefinition = LEVEL_CATALOG[levelIndex];
      element.classList.toggle('selected', levelIndex === activeLevelIndex);
      if (levelDefinition) {
        const cleared = clearedLevelIds.includes(levelDefinition.id);
        element.textContent = cleared ? `✓ ${levelDefinition.nameZh}` : levelDefinition.nameZh;
      }
    });
  }

  /**
   * 根据战局阶段切换开场、暂停、胜利或战损浮层。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  updateOverlayState(missionState) {
    if (this.renderedPhase === missionState.phase && missionState.phase !== 'ready') {
      return;
    }
    this.renderedPhase = missionState.phase;

    const overlay = this.elements.overlay;
    if (!overlay) {
      return;
    }

    if (missionState.phase === 'playing' || missionState.phase === 'choosing_upgrade') {
      overlay.hidden = true;
      return;
    }

    overlay.hidden = false;
    const isReady = missionState.phase === 'ready';
    const isPaused = missionState.phase === 'paused';
    const isVictory = missionState.phase === 'victory';

    if (this.elements.setupSelectors) {
      this.elements.setupSelectors.hidden = !isReady;
    }
    if (this.elements.summaryStats) {
      this.elements.summaryStats.hidden = isReady || isPaused;
      if (!isReady && !isPaused) {
        this.elements.summaryStats.textContent = `总积分 ${missionState.score} · 成功撤离幸存者 ${missionState.rescuedSurvivorsCount}/${missionState.totalSurvivorsInLevel} · 击毁天启机械 ${missionState.enemiesDestroyedCount}`;
      }
    }

    if (isReady) {
      this.setOverlayTexts(
        '大寂灭后第 50 年 · 719 外勤突击档案',
        '废土要塞',
        missionState.levelDefinition.briefingZh,
        '出击任务',
        '',
      );
    } else if (isPaused) {
      this.setOverlayTexts(
        '战区态势冻结',
        '行动暂停',
        '检查载具护甲与营救人数后继续向北突进。',
        '继续突击',
        '重新部署',
      );
    } else if (isVictory) {
      this.setOverlayTexts(
        '天启据点已摧毁',
        '战区解放！',
        '早期抹杀者原型机已失去信号，719 救援车队安全掌控该段防线。',
        '突入下一战区',
        '重玩本战区',
      );
    } else {
      this.setOverlayTexts(
        '载具装甲击穿',
        '突击受挫',
        '先利用榴弹远程拆毁固定炮台，并及时前往 719 撤离坪交付幸存者修复装甲。',
        '再次出击',
        '返回整备车库',
      );
    }
  }

  /**
   * 批量写入浮层标题、说明与按钮文案。
   * @param {string} eyebrow - 眉标文案。
   * @param {string} heading - 主标题。
   * @param {string} description - 描述文本。
   * @param {string} primaryLabel - 主按钮文案。
   * @param {string} secondaryLabel - 次按钮文案（空字符串时隐藏）。
   * @returns {void}
   */
  setOverlayTexts(eyebrow, heading, description, primaryLabel, secondaryLabel) {
    if (this.elements.overlayEyebrow) {
      this.elements.overlayEyebrow.textContent = eyebrow;
    }
    if (this.elements.overlayHeading) {
      this.elements.overlayHeading.textContent = heading;
    }
    if (this.elements.overlayDescription) {
      this.elements.overlayDescription.textContent = description;
    }
    if (this.elements.primaryAction) {
      this.elements.primaryAction.textContent = primaryLabel;
    }
    if (this.elements.secondaryAction) {
      this.elements.secondaryAction.hidden = !secondaryLabel;
      this.elements.secondaryAction.textContent = secondaryLabel;
    }
  }
}
