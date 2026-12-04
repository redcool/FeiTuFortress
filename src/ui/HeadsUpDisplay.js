/**
 * 战中 HUD、719 地下基地三线改装面板与生存导弹大招按钮控制器。
 * 原因：专门负责 DOM 展示与交互事件转发，所有业务状态统一经由 GameOrchestrator 驱动。
 */
import { BASE_UPGRADE_CATALOG } from '../generated/BaseUpgradeCatalog.js';
import { WEAPON_RULES } from '../generated/GameTuning.js';
import { LEVEL_CATALOG } from '../generated/LevelCatalog.js';
import { VEHICLE_CATALOG } from '../generated/VehicleCatalog.js';
import { TacticalMinimap } from './TacticalMinimap.js';

export class HeadsUpDisplay {
  /**
   * 绑定页面全部 UI 元素并注册交互回调。
   * @param {Record<string, Function>} handlers - 由启动入口注入的编排器回调集合。
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.activeGarageTab = 'deploy';
    this.renderedPhase = '';
    this.renderedUpgradeSignature = '';
    this.renderedGarageSignature = '';

    this.elements = {
      levelTitle: document.getElementById('hud-level-title'),
      plateFill: document.getElementById('hud-plate-fill'),
      armorFill: document.getElementById('hud-armor-fill'),
      armorValue: document.getElementById('hud-armor-value'),
      loadValue: document.getElementById('hud-load-value'),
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
      missileDock: document.getElementById('missile-action-dock'),
      missileButton: document.getElementById('button-missile-salvo'),
      missileCountLabel: document.getElementById('missile-count-label'),
      missileTargetLabel: document.getElementById('missile-target-label'),
      missileModeButton: document.getElementById('button-missile-mode'),
      overlay: document.getElementById('mission-overlay'),
      overlayEyebrow: document.getElementById('overlay-eyebrow'),
      overlayHeading: document.getElementById('overlay-heading'),
      overlayDescription: document.getElementById('overlay-description'),
      setupSelectors: document.getElementById('setup-selectors'),
      garageAlloyValue: document.getElementById('garage-alloy-value'),
      garageFuelName: document.getElementById('garage-fuel-name'),
      garageFuelValue: document.getElementById('garage-fuel-value'),
      garageLoadValue: document.getElementById('garage-load-value'),
      garageCellsValue: document.getElementById('garage-cells-value'),
      pauseAudioControls: document.getElementById('pause-audio-controls'),
      sliderMaster: /** @type {HTMLInputElement | null} */ (
        document.getElementById('slider-volume-master')
      ),
      sliderMusic: /** @type {HTMLInputElement | null} */ (
        document.getElementById('slider-volume-music')
      ),
      sliderEffects: /** @type {HTMLInputElement | null} */ (
        document.getElementById('slider-volume-effects')
      ),
      labelMaster: document.getElementById('label-volume-master'),
      labelMusic: document.getElementById('label-volume-music'),
      labelEffects: document.getElementById('label-volume-effects'),
      modeRogueliteButton: document.getElementById('button-mode-roguelite'),
      modeClassicButton: document.getElementById('button-mode-classic'),
      slotCannonButton: document.getElementById('button-slot-cannon'),
      slotMeleeButton: document.getElementById('button-slot-melee'),
      garageMissileAutoButton: document.getElementById('button-garage-missile-auto'),
      classicLevelGroup: document.getElementById('classic-level-group'),
      vehicleList: document.getElementById('vehicle-selector-list'),
      levelList: document.getElementById('level-selector-list'),
      equippedCoreTitle: document.getElementById('equipped-core-title'),
      equippedCoreDesc: document.getElementById('equipped-core-desc'),
      upgradeCoreButton: document.getElementById('button-upgrade-core'),
      energyCoreList: document.getElementById('energy-core-list'),
      baseUpgradeList: document.getElementById('base-upgrade-list'),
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
    this.buildVehicleSelectorButtons();
    this.buildLevelSelectorButtons();
    this.bindButtonActions();
    this.bindGarageTabs();
    this.bindUpgradeHotkeys();
  }

  /**
   * 绑定基地三标签页（出击配装 / 能量核心 / 基地三线改装）。
   * @returns {void}
   */
  bindGarageTabs() {
    document.querySelectorAll('.garage-tab').forEach(tabButton => {
      tabButton.addEventListener('click', () => {
        const targetTab = tabButton.getAttribute('data-garage-tab') || 'deploy';
        this.activeGarageTab = targetTab;
        document.querySelectorAll('.garage-tab').forEach(item => {
          item.classList.toggle('active', item.getAttribute('data-garage-tab') === targetTab);
        });
        for (const panelId of ['deploy', 'cores', 'upgrades']) {
          const panel = document.getElementById(`garage-panel-${panelId}`);
          if (panel) {
            panel.hidden = panelId !== targetTab;
          }
        }
      });
    });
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
        `<small>耐久 ${vehicleProfile.maximumHitPoints} · 载客 ${vehicleProfile.passengerCapacity} 人 · 速度 ${vehicleProfile.moveSpeed}</small>`,
      ].join('');
      button.addEventListener('click', () => {
        this.handlers.onSelectVehicle?.(vehicleProfile.id);
      });
      container.appendChild(button);
    }
  }

  /**
   * 构建经典模式战区选择按钮列表。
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
        this.handlers.onSelectLevel?.(index);
      });
      container.appendChild(button);
    });
  }

  /**
   * 绑定 HUD 顶部工具按钮、导弹大招钮与基地交互按钮。
   * @returns {void}
   */
  bindButtonActions() {
    this.elements.pauseButton?.addEventListener('click', () => this.handlers.onTogglePause?.());
    this.elements.muteButton?.addEventListener('click', () => {
      const muted = this.handlers.onToggleMute?.();
      if (this.elements.muteButton) {
        this.elements.muteButton.textContent = muted ? '静音' : '音效开';
      }
    });

    this.elements.missileButton?.addEventListener('click', () => {
      this.handlers.onFireMissileSalvo?.();
    });
    this.elements.missileModeButton?.addEventListener('click', () => {
      this.handlers.onToggleMissileAuto?.();
    });
    this.elements.garageMissileAutoButton?.addEventListener('click', () => {
      this.handlers.onToggleMissileAuto?.();
    });

    this.elements.modeRogueliteButton?.addEventListener('click', () => {
      this.handlers.onSwitchGameMode?.('roguelite');
    });
    this.elements.modeClassicButton?.addEventListener('click', () => {
      this.handlers.onSwitchGameMode?.('classic');
    });

    this.elements.slotCannonButton?.addEventListener('click', () => {
      this.handlers.onSelectPrimaryHeavySlot?.('cannon');
    });
    this.elements.slotMeleeButton?.addEventListener('click', () => {
      this.handlers.onSelectPrimaryHeavySlot?.('melee');
    });

    this.elements.upgradeCoreButton?.addEventListener('click', () => {
      this.handlers.onUpgradeEquippedCore?.();
    });

    this.elements.primaryAction?.addEventListener('click', () => {
      if (this.renderedPhase === 'victory') {
        this.handlers.onAdvanceNextLevel?.();
      } else if (this.renderedPhase === 'paused') {
        this.handlers.onTogglePause?.();
      } else {
        this.handlers.onStartMission?.();
      }
    });

    this.elements.secondaryAction?.addEventListener('click', () => {
      if (this.renderedPhase === 'ready') {
        this.handlers.onResumeCheckpoint?.();
      } else {
        this.handlers.onRestartMission?.();
      }
    });

    const bindVolumeSlider = (sliderElement, labelElement, busKey) => {
      sliderElement?.addEventListener('input', () => {
        const percent = Number(sliderElement.value);
        if (labelElement) {
          labelElement.textContent = `${percent}%`;
        }
        this.handlers.onChangeAudioVolume?.({ [busKey]: percent / 100 });
      });
    };
    bindVolumeSlider(this.elements.sliderMaster, this.elements.labelMaster, 'master');
    bindVolumeSlider(this.elements.sliderMusic, this.elements.labelMusic, 'music');
    bindVolumeSlider(this.elements.sliderEffects, this.elements.labelEffects, 'effects');
  }

  /**
   * 同步三总线音量滑条显示值（与音频持久化设置保持一致）。
   * @param {{ master: number, music: number, effects: number, muted: boolean }} settings - 当前音频设置。
   * @returns {void}
   */
  syncAudioSettingsUi(settings) {
    const applyOne = (slider, label, ratio) => {
      const percent = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
      if (slider) slider.value = String(percent);
      if (label) label.textContent = `${percent}%`;
    };
    applyOne(this.elements.sliderMaster, this.elements.labelMaster, settings.master);
    applyOne(this.elements.sliderMusic, this.elements.labelMusic, settings.music);
    applyOne(this.elements.sliderEffects, this.elements.labelEffects, settings.effects);
    if (this.elements.muteButton) {
      this.elements.muteButton.textContent = settings.muted ? '静音' : '音效开';
    }
  }

  /**
   * 绑定 1 / 2 / 3 数字快捷键（供经典模式弹窗三选一使用）。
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
      const upgradeId = buttons?.[keyIndex]?.getAttribute('data-upgrade-id');
      if (upgradeId) {
        this.handlers.onChooseUpgrade?.(upgradeId);
      }
    });
  }

  /**
   * 应用 FTCommonTools 读取到的安全区内缩。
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
   * 刷新 HUD、雷达、导弹按钮与 719 地下基地面板。
   * @param {Record<string, any>} missionState - 当前战局状态。
   * @param {Record<string, any> | null} bossSummary - 关底 BOSS 摘要。
   * @param {Record<string, any> | null} [joystickVisual] - 浮动摇杆状态。
   * @param {Record<string, any> | null} [progressSnapshot] - 战绩快照。
   * @param {Record<string, any> | null} [garageSnapshot] - 719 基地档案快照。
   * @param {Record<string, any> | null} [runState] - 当前肉鸽行程状态。
   * @returns {void}
   */
  renderHud(
    missionState,
    bossSummary,
    joystickVisual = null,
    progressSnapshot = null,
    garageSnapshot = null,
    runState = null,
  ) {
    const vehicle = missionState.vehicle;
    const hullPercent = Math.max(0, Math.min(100, (vehicle.hitPoints / vehicle.maximumHitPoints) * 100));
    const maxPlates = vehicle.maximumArmorPlates ?? 0;
    const platePercent =
      maxPlates > 0 ? Math.max(0, Math.min(100, ((vehicle.armorPlates ?? 0) / maxPlates) * 100)) : 0;

    const weaponProfile =
      WEAPON_RULES.explosiveLevels[vehicle.explosiveWeaponLevel - 1] ??
      WEAPON_RULES.explosiveLevels[0];
    const effectiveExplosiveCooldown =
      vehicle.profile.explosiveCooldownSeconds *
      (vehicle.tacticalModifiers?.explosiveCooldownMultiplier ?? 1.0);
    const explosiveCooldownPercent =
      vehicle.primaryHeavySlot === 'melee'
        ? 100
        : Math.max(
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
    if (this.elements.plateFill) {
      this.elements.plateFill.style.width = `${platePercent.toFixed(1)}%`;
    }
    if (this.elements.armorFill) {
      this.elements.armorFill.style.width = `${hullPercent.toFixed(1)}%`;
    }
    if (this.elements.armorValue) {
      this.elements.armorValue.textContent =
        maxPlates > 0
          ? `甲 ${Math.ceil(vehicle.armorPlates ?? 0)}/${maxPlates} · 久 ${Math.ceil(vehicle.hitPoints)}`
          : `耐久 ${Math.ceil(vehicle.hitPoints)} / ${vehicle.maximumHitPoints}`;
    }
    if (this.elements.loadValue) {
      if (missionState.gameMode === 'roguelite') {
        const overloadMark = vehicle.overloaded ? '超载!' : '';
        this.elements.loadValue.textContent = `${vehicle.loadUsedTons}/${vehicle.loadCapacityTons}t ${overloadMark} · ${runState?.runAlloyEarned ?? 0}合`;
      } else {
        this.elements.loadValue.textContent = '经典模式';
      }
    }
    if (this.elements.passengersValue) {
      this.elements.passengersValue.textContent = `${vehicle.carriedSurvivors.length}/${vehicle.profile.passengerCapacity} · 救${missionState.rescuedSurvivorsCount}`;
    }
    if (this.elements.weaponValue) {
      if (vehicle.primaryHeavySlot === 'melee') {
        this.elements.weaponValue.textContent = '近战槽 · 破城电锯撞矛';
      } else {
        const tacticSuffix = vehicle.explosiveOvercharged
          ? ' · 过载就绪'
          : vehicle.isBracingStationary
            ? ' · 停驻蓄力'
            : '';
        this.elements.weaponValue.textContent = `Lv.${weaponProfile.level} ${weaponProfile.nameZh}${tacticSuffix}`;
      }
    }
    if (this.elements.explosiveCooldownFill) {
      this.elements.explosiveCooldownFill.style.width = `${explosiveCooldownPercent.toFixed(1)}%`;
      this.elements.explosiveCooldownFill.classList.toggle(
        'overcharged',
        Boolean(vehicle.explosiveOvercharged || vehicle.primaryHeavySlot === 'melee'),
      );
    }
    if (this.elements.scoreValue) {
      this.elements.scoreValue.textContent = String(missionState.score).padStart(5, '0');
    }
    if (this.elements.bestScoreValue && progressSnapshot) {
      this.elements.bestScoreValue.textContent = `最高纪录 ${String(Math.max(progressSnapshot.bestScore, missionState.score)).padStart(5, '0')}`;
    }

    this.updateMissileActionDock(missionState);
    this.tacticalMinimap.renderMinimap(missionState);
    this.updateBossHealthBar(bossSummary);
    this.updateMissionBanner(missionState);
    this.updateFloatingJoystick(missionState.phase === 'playing' ? joystickVisual : null);
    this.updateSelectionHighlight(
      vehicle.profile.id,
      missionState.levelIndex,
      progressSnapshot?.clearedLevelIds ?? [],
    );
    this.updateGaragePanel(missionState, garageSnapshot);
    this.updateUpgradeModal(missionState);
    this.updateOverlayState(missionState, garageSnapshot);
  }

  /**
   * 刷新右下角唯一大招按钮（生存优先追踪导弹齐射）与手/自动切换状态。
   * @param {Record<string, any>} missionState - 战局状态。
   * @returns {void}
   */
  updateMissileActionDock(missionState) {
    const dock = this.elements.missileDock;
    if (!dock) {
      return;
    }
    const visible = missionState.phase === 'playing';
    dock.hidden = !visible;
    if (!visible) {
      return;
    }
    const vehicle = missionState.vehicle;
    const charges = vehicle.missileCharges ?? 0;
    const target = vehicle.lockedMissileTarget;
    if (this.elements.missileCountLabel) {
      this.elements.missileCountLabel.textContent = `余 ${charges} 发`;
    }
    if (this.elements.missileTargetLabel) {
      this.elements.missileTargetLabel.textContent = target
        ? `最危：${target.nameZh}`
        : '暂无高危目标';
    }
    if (this.elements.missileButton) {
      this.elements.missileButton.disabled =
        charges <= 0 || !target || (vehicle.missileCooldownRemainingSeconds ?? 0) > 0;
    }
    if (this.elements.missileModeButton) {
      const autoOn = Boolean(vehicle.missileAutoFire);
      this.elements.missileModeButton.textContent = autoOn ? '自动' : '手动';
      this.elements.missileModeButton.classList.toggle('auto-on', autoOn);
    }
  }

  /**
   * 渲染 719 地下基地资源栏、能量核心科技树与三线改装网格。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any> | null} garageSnapshot - 基地档案快照。
   * @returns {void}
   */
  updateGaragePanel(missionState, garageSnapshot) {
    if (!garageSnapshot || missionState.phase !== 'ready') {
      return;
    }
    const isRoguelite = missionState.gameMode === 'roguelite';
    this.elements.modeRogueliteButton?.classList.toggle('selected', isRoguelite);
    this.elements.modeClassicButton?.classList.toggle('selected', !isRoguelite);
    if (this.elements.classicLevelGroup) {
      this.elements.classicLevelGroup.hidden = isRoguelite;
    }
    this.elements.slotCannonButton?.classList.toggle(
      'selected',
      garageSnapshot.primaryHeavySlot === 'cannon',
    );
    this.elements.slotMeleeButton?.classList.toggle(
      'selected',
      garageSnapshot.primaryHeavySlot === 'melee',
    );
    if (this.elements.garageMissileAutoButton) {
      this.elements.garageMissileAutoButton.textContent = garageSnapshot.missileAutoFire
        ? '导弹：自动托管'
        : '导弹：手动大招';
      this.elements.garageMissileAutoButton.classList.toggle(
        'selected',
        Boolean(garageSnapshot.missileAutoFire),
      );
    }

    if (this.elements.garageAlloyValue) {
      this.elements.garageAlloyValue.textContent = `${garageSnapshot.alloy} 合金`;
    }
    if (this.elements.garageFuelName) {
      this.elements.garageFuelName.textContent = garageSnapshot.equippedCore.fuelNameZh;
    }
    if (this.elements.garageFuelValue) {
      this.elements.garageFuelValue.textContent = `${garageSnapshot.currentFuelCount}`;
    }
    if (this.elements.garageLoadValue) {
      const preview = garageSnapshot.loadPreview;
      this.elements.garageLoadValue.textContent = `${preview.usedTons} / ${preview.capacityTons} 吨`;
    }
    if (this.elements.garageCellsValue) {
      this.elements.garageCellsValue.textContent = `${garageSnapshot.bioCells ?? 0}`;
    }

    const signature = JSON.stringify({
      alloy: garageSnapshot.alloy,
      bioCells: garageSnapshot.bioCells ?? 0,
      coreId: garageSnapshot.equippedCore.id,
      coreLevel: garageSnapshot.coreLevel,
      fuel: garageSnapshot.currentFuelCount,
      unlocked: garageSnapshot.unlockedCoreIds,
      upgrades: garageSnapshot.baseUpgradeLevels,
      ownedVehicles: garageSnapshot.ownedVehicleIds,
      wrecks: garageSnapshot.discoveredWreckVehicleIds,
      rentedVehicle: garageSnapshot.rentedVehicleId,
      rescuedTotal: garageSnapshot.totalRescuedSurvivors,
      selectedVehicle: missionState.vehicle.profile.id,
    });
    if (signature === this.renderedGarageSignature) {
      return;
    }
    this.renderedGarageSignature = signature;

    // 刷新 719 战车底盘卡片（覆盖 5 类获取途径：初始 / 租用+买断+成就 / 精英残车缴获修复 / 生物细胞培育）
    if (this.elements.vehicleList && Array.isArray(garageSnapshot.vehicles)) {
      this.elements.vehicleList.innerHTML = '';
      for (const vehicle of garageSnapshot.vehicles) {
        const card = document.createElement('div');
        card.className = `selector-card${missionState.vehicle.profile.id === vehicle.id ? ' selected' : ''}`;
        card.dataset.vehicleId = vehicle.id;

        let statusLine = '状态：已入库（点击出击）';
        if (!vehicle.owned) {
          if (vehicle.unlockMode === 'wreck_salvage') {
            statusLine = vehicle.wreckDiscovered
              ? `残车已拖回基地 · 需 ${vehicle.purchaseAlloyCost} 合金修复`
              : '未发现 · 击破精英赏金防线可缴获残车';
          } else if (vehicle.unlockMode === 'bio_breed') {
            statusLine = `生物培育 · 粘结细胞 ${vehicle.bioCellsOwned}/${vehicle.bioCellCost} + ${vehicle.purchaseAlloyCost} 合金`;
          } else if (vehicle.rented) {
            statusLine = '状态：已租用（结算扣 35% 合金税）';
          } else {
            statusLine = `未解锁 · 救人成就 ${vehicle.rescueProgress}/${vehicle.rescueAchievementTarget}`;
          }
        }

        card.innerHTML = [
          `<span class="card-tag">${vehicle.roleTagZh}</span>`,
          `<strong>${vehicle.nameZh}</strong>`,
          `<p>${vehicle.descriptionZh}</p>`,
          `<small>耐久 ${vehicle.maximumHitPoints} · 载客 ${vehicle.passengerCapacity} · 速度 ${vehicle.moveSpeed}</small>`,
          `<small style="color:#ffd159;display:block;margin-top:4px;">${statusLine}</small>`,
        ].join('');

        if (vehicle.owned) {
          card.style.cursor = 'pointer';
          card.addEventListener('click', () => this.handlers.onSelectVehicle?.(vehicle.id));
        } else {
          const actionRow = document.createElement('div');
          actionRow.className = 'mode-switch-row';
          actionRow.style.marginTop = '8px';

          if (vehicle.unlockMode === 'wreck_salvage') {
            const repairBtn = document.createElement('button');
            repairBtn.type = 'button';
            repairBtn.className = 'level-pill';
            repairBtn.textContent = vehicle.wreckDiscovered
              ? `修复残车 ${vehicle.purchaseAlloyCost} 合金`
              : '待精英房缴获';
            repairBtn.disabled =
              !vehicle.wreckDiscovered || garageSnapshot.alloy < vehicle.purchaseAlloyCost;
            repairBtn.addEventListener('click', event => {
              event.stopPropagation();
              this.handlers.onRepairWreckVehicle?.(vehicle.id);
            });
            actionRow.appendChild(repairBtn);
          } else if (vehicle.unlockMode === 'bio_breed') {
            const breedBtn = document.createElement('button');
            breedBtn.type = 'button';
            breedBtn.className = 'level-pill';
            breedBtn.textContent = `培育（${vehicle.bioCellCost}细胞+${vehicle.purchaseAlloyCost}合）`;
            breedBtn.disabled =
              vehicle.bioCellsOwned < vehicle.bioCellCost ||
              garageSnapshot.alloy < vehicle.purchaseAlloyCost;
            breedBtn.addEventListener('click', event => {
              event.stopPropagation();
              this.handlers.onBreedBioVehicle?.(vehicle.id);
            });
            actionRow.appendChild(breedBtn);
          } else {
            const rentBtn = document.createElement('button');
            rentBtn.type = 'button';
            rentBtn.className = `level-pill${vehicle.rented ? ' selected' : ''}`;
            rentBtn.textContent = vehicle.rented ? '租用出击中' : '0 门槛租用';
            rentBtn.addEventListener('click', event => {
              event.stopPropagation();
              this.handlers.onRentVehicle?.(vehicle.id);
            });

            const buyBtn = document.createElement('button');
            buyBtn.type = 'button';
            buyBtn.className = 'level-pill';
            buyBtn.textContent = `买断 ${vehicle.purchaseAlloyCost} 合金`;
            buyBtn.disabled = garageSnapshot.alloy < vehicle.purchaseAlloyCost;
            buyBtn.addEventListener('click', event => {
              event.stopPropagation();
              this.handlers.onPurchaseVehicle?.(vehicle.id);
            });

            actionRow.appendChild(rentBtn);
            actionRow.appendChild(buyBtn);
          }
          card.appendChild(actionRow);
        }

        this.elements.vehicleList.appendChild(card);
      }
    }

    // 刷新能量核心顶栏与 7 款核心科技树
    const coreStatus = garageSnapshot.coreUpgradeStatus;
    if (this.elements.equippedCoreTitle) {
      this.elements.equippedCoreTitle.textContent = `${coreStatus.core.nameZh} Lv.${coreStatus.currentLevel}/${coreStatus.core.maxLevel}`;
    }
    if (this.elements.equippedCoreDesc) {
      this.elements.equippedCoreDesc.textContent = `${coreStatus.core.passiveTraitZh}（升级需 ${coreStatus.nextAlloyCost} 合金 + ${coreStatus.nextFuelCost} ${coreStatus.core.fuelNameZh}）`;
    }
    if (this.elements.upgradeCoreButton) {
      this.elements.upgradeCoreButton.disabled = !coreStatus.canUpgrade;
      this.elements.upgradeCoreButton.textContent =
        coreStatus.currentLevel >= coreStatus.core.maxLevel
          ? '核心已满级'
          : `升级核心（${coreStatus.nextAlloyCost}合 + ${coreStatus.nextFuelCost}燃）`;
    }

    if (this.elements.energyCoreList) {
      this.elements.energyCoreList.innerHTML = '';
      for (const core of garageSnapshot.energyCores) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `garage-item-card${core.equipped ? ' equipped' : ''}`;
        const actionLabel = core.equipped
          ? `已装配 · Lv.${core.level}`
          : core.unlocked
            ? `点击切换 · Lv.${core.level}`
            : `解锁需 ${core.unlockAlloyCost} 合金`;
        button.innerHTML = [
          `<span class="item-meta">${core.tierLabelZh} · 载重 ${core.baseLoadTons}t</span>`,
          `<strong>${core.nameZh}</strong>`,
          `<p>${core.passiveTraitZh}</p>`,
          `<small>${actionLabel}（掉落：${core.fuelNameZh}）</small>`,
        ].join('');
        button.addEventListener('click', () => {
          this.handlers.onSelectOrUnlockCore?.(core.id);
        });
        this.elements.energyCoreList.appendChild(button);
      }
    }

    // 刷新基地三线改造卡片（车载武器 / 车载装备 / 车辆动力）
    if (this.elements.baseUpgradeList) {
      this.elements.baseUpgradeList.innerHTML = '';
      for (const item of BASE_UPGRADE_CATALOG) {
        const level = garageSnapshot.baseUpgradeLevels[item.id] ?? 0;
        const nextCost = item.baseAlloyCost + level * item.costStepAlloy;
        const isMax = level >= item.maxLevel;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `garage-item-card${level > 0 ? ' equipped' : ''}`;
        button.innerHTML = [
          `<span class="item-meta">${item.categoryZh} · Lv.${level}/${item.maxLevel}</span>`,
          `<strong>${item.nameZh}</strong>`,
          `<p>${item.descriptionZh}</p>`,
          `<small>${isMax ? '已满级' : `升级：${nextCost} 合金`}</small>`,
        ].join('');
        button.addEventListener('click', () => {
          this.handlers.onUpgradeBaseItem?.(item.id);
        });
        this.elements.baseUpgradeList.appendChild(button);
      }
    }
  }

  /**
   * 更新全屏浮动摇杆显示位置。
   * @param {Record<string, any> | null} joystickVisual - 摇杆显示状态。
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
   * 刷新关底 BOSS 血条。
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
   * 刷新顶部战况横幅。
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
   * 渲染经典模式弹窗三选一（Roguelite 模式改用地面实体底座零弹窗）。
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
      button.addEventListener('click', () => this.handlers.onChooseUpgrade?.(card.id));
      cardList.appendChild(button);
    });
  }

  /**
   * 高亮当前选中的载具与经典模式战区。
   * @param {string} activeVehicleId - 选中载具编号。
   * @param {number} activeLevelIndex - 选中关卡索引。
   * @param {string[]} clearedLevelIds - 已解放战区编号。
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
   * 切换开场基地、暂停、胜利或战损浮层。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {Record<string, any> | null} garageSnapshot - 基地快照。
   * @returns {void}
   */
  updateOverlayState(missionState, garageSnapshot) {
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
    if (this.elements.pauseAudioControls) {
      this.elements.pauseAudioControls.hidden = !isPaused;
    }
    if (this.elements.summaryStats) {
      this.elements.summaryStats.hidden = isReady || isPaused;
      if (!isReady && !isPaused) {
        const settlement = garageSnapshot?.lastRunSettlement;
        const settlementText =
          missionState.gameMode === 'roguelite' && settlement
            ? ` · 带回基地：+${settlement.netAlloy} 合金、+${settlement.fuelEarned} ${settlement.fuelNameZh}`
            : '';
        this.elements.summaryStats.textContent = `总积分 ${missionState.score} · 击毁敌军 ${missionState.enemiesDestroyedCount}${settlementText}`;
      }
    }

    if (isReady) {
      const checkpoint = garageSnapshot?.checkpointSummary;
      const resumeLabel =
        missionState.gameMode === 'roguelite' && checkpoint
          ? `继续上次进度（${checkpoint.chapterNameZh} · 房 ${checkpoint.roomNumber}/${checkpoint.totalRooms}）`
          : '';
      this.setOverlayTexts(
        '大寂灭后第 50 年 · 719 地下基地整备中心',
        '废土要塞',
        missionState.levelDefinition.briefingZh || '清房后开车踩地面底座三选一，驶入北侧三道闸门推进 8 房章节。',
        missionState.gameMode === 'roguelite' ? '出击第 1 房（4 章 × 8 房肉鸽）' : '出击经典战区',
        resumeLabel,
      );
    } else if (isPaused) {
      this.setOverlayTexts(
        '战区态势冻结',
        '行动暂停',
        '检查外挂装甲板、核心负载与导弹余量后继续推进。',
        '继续突击',
        '返回基地整备',
      );
    } else if (isVictory) {
      const canContinueChapter =
        missionState.gameMode === 'roguelite' && Boolean(garageSnapshot?.hasNextChapter);
      this.setOverlayTexts(
        '天启要塞核心已摧毁',
        canContinueChapter
          ? '本章 8 房攻克！'
          : missionState.gameMode === 'roguelite'
            ? '四大战区全线凯旋！'
            : '战区解放！',
        canContinueChapter
          ? '合金与能量核心燃料已入库，可携当前满配流派直接突入下一大章，或返回 719 基地升级反应堆！'
          : '带回的合金与能量核心燃料已自动入库，回基地升级反应堆与三线装备后再战！',
        canContinueChapter
          ? '突入下一大章（保留构筑）'
          : missionState.gameMode === 'roguelite'
            ? '返回基地整备'
            : '突入下一战区',
        canContinueChapter ? '凯旋返回基地整备' : '立刻再开一局',
      );
    } else {
      this.setOverlayTexts(
        '车体耐久耗尽',
        '突击撤退',
        '本局搜集的合金与能量核心燃料已安全带回 719 基地，升级装甲板或更换能量核心后再冲！',
        '立刻再次出击',
        '返回基地整备',
      );
    }
  }

  /**
   * 批量写入浮层文本与按钮标签。
   * @param {string} eyebrow - 眉标文案。
   * @param {string} heading - 主标题。
   * @param {string} description - 描述文本。
   * @param {string} primaryLabel - 主按钮文案。
   * @param {string} secondaryLabel - 次按钮文案。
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
