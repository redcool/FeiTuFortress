/**
 * 幸存者营救与撤离交付系统。
 * 原因：完整复刻《赤色要塞》“炸笼救人 → 奔跑登车 → 撤离坪下车拿分升级”的核心闭环。
 */
import { RESCUE_RULES } from '../generated/GameTuning.js';

export class RescueSystem {
  /**
   * 在被炸毁的拘押所位置释放全部被困幸存者（含可选的红标队长）。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {string} prisonCampId - 被摧毁的拘押所编号。
   * @returns {number} 实际释放的幸存者数量。
   */
  releaseSurvivorsFromPrison(missionState, prisonCampId) {
    const prisonCamp = missionState.prisonCamps.find(item => item.id === prisonCampId);
    if (!prisonCamp) {
      return 0;
    }
    const totalCount = prisonCamp.regularSurvivorCount + (prisonCamp.includesCaptain ? 1 : 0);
    for (let index = 0; index < totalCount; index += 1) {
      const angleRadians = (index / Math.max(1, totalCount)) * Math.PI * 2;
      const isCaptain = prisonCamp.includesCaptain && index === 0;
      missionState.survivors.push({
        id: ++missionState.serialCounter,
        isCaptain,
        positionX: prisonCamp.positionX + Math.cos(angleRadians) * 1.4,
        positionZ: prisonCamp.positionZ + Math.sin(angleRadians) * 1.4,
        state: 'waiting',
        wavePhaseSeconds: index * 0.9,
      });
    }
    return totalCount;
  }

  /**
   * 更新地面幸存者向载具奔跑登车，以及载具停靠 719 撤离坪时的逐人卸载逻辑。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 固定时间步长（秒）。
   * @returns {Array<Record<string, any>>} 本帧营救与撤离事件列表。
   */
  updateRescue(missionState, deltaSeconds) {
    /** @type {Array<Record<string, any>>} */
    const frameEvents = [];

    this.updateGroundSurvivors(missionState, deltaSeconds, frameEvents);
    this.updateExtractionUnloading(missionState, deltaSeconds, frameEvents);

    missionState.survivors = missionState.survivors.filter(
      survivor => survivor.state === 'waiting',
    );
    return frameEvents;
  }

  /**
   * 推进地面等待救援的幸存者朝载具移动并在靠近时登车。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  updateGroundSurvivors(missionState, deltaSeconds, frameEvents) {
    const vehicle = missionState.vehicle;
    const hasFreeSeat = vehicle.carriedSurvivors.length < vehicle.profile.passengerCapacity;
    const detectRadius =
      RESCUE_RULES.survivorDetectRadius * (vehicle.tacticalModifiers?.rescueDetectScale ?? 1.0);
    const boardRadius =
      RESCUE_RULES.survivorBoardRadius *
      Math.min(1.8, vehicle.tacticalModifiers?.rescueDetectScale ?? 1.0);
    const survivorSpeed =
      RESCUE_RULES.survivorMoveSpeed * (vehicle.tacticalModifiers?.survivorSpeedScale ?? 1.0);

    for (const survivor of missionState.survivors) {
      if (survivor.state !== 'waiting') {
        continue;
      }
      survivor.wavePhaseSeconds += deltaSeconds * 6.0;
      const offsetX = vehicle.positionX - survivor.positionX;
      const offsetZ = vehicle.positionZ - survivor.positionZ;
      const distance = Math.hypot(offsetX, offsetZ);

      if (!hasFreeSeat) {
        continue;
      }

      if (distance <= boardRadius) {
        survivor.state = 'boarded';
        vehicle.carriedSurvivors.push({
          id: survivor.id,
          isCaptain: survivor.isCaptain,
        });
        frameEvents.push({
          kind: 'survivor_boarded',
          isCaptain: survivor.isCaptain,
          positionX: vehicle.positionX,
          positionZ: vehicle.positionZ,
          carriedCount: vehicle.carriedSurvivors.length,
        });
        continue;
      }

      if (distance <= detectRadius && distance > 0.01) {
        const moveStep = survivorSpeed * deltaSeconds;
        survivor.positionX += (offsetX / distance) * moveStep;
        survivor.positionZ += (offsetZ / distance) * moveStep;
      }
    }
  }

  /**
   * 检测玩家载具是否位于 719 撤离坪内，若是则按固定间隔卸下幸存者并发放奖励事件。
   * @param {Record<string, any>} missionState - 战局状态。
   * @param {number} deltaSeconds - 时间步长。
   * @param {Array<Record<string, any>>} frameEvents - 事件输出列表。
   * @returns {void}
   */
  updateExtractionUnloading(missionState, deltaSeconds, frameEvents) {
    const vehicle = missionState.vehicle;
    let insideExtractionPad = null;

    for (const extractionPad of missionState.extractionPads) {
      extractionPad.activePulseSeconds += deltaSeconds;
      const distance = Math.hypot(
        vehicle.positionX - extractionPad.positionX,
        vehicle.positionZ - extractionPad.positionZ,
      );
      if (distance <= RESCUE_RULES.extractionPadRadius) {
        insideExtractionPad = extractionPad;
      }

      // 载有幸存者逼近撤离坪时召唤 719 救援运输机降落悬停，卸完人后缓缓拉升离场。
      const shouldChopperDescend =
        vehicle.carriedSurvivors.length > 0 && distance <= RESCUE_RULES.helicopterApproachRadius;
      extractionPad.chopperActive = shouldChopperDescend;
      const targetAltitude = shouldChopperDescend
        ? RESCUE_RULES.helicopterHoverAltitude
        : RESCUE_RULES.helicopterCruiseAltitude;
      const altitudeBlend = Math.min(1, deltaSeconds * 3.4);
      extractionPad.chopperAltitude +=
        (targetAltitude - extractionPad.chopperAltitude) * altitudeBlend;
      extractionPad.chopperRotorAngleRadians += deltaSeconds * (shouldChopperDescend ? 26.0 : 12.0);
    }

    if (!insideExtractionPad || vehicle.carriedSurvivors.length === 0) {
      vehicle.unloadTimerSeconds = 0;
      return;
    }

    vehicle.unloadTimerSeconds += deltaSeconds;
    if (vehicle.unloadTimerSeconds < RESCUE_RULES.unloadIntervalSeconds) {
      return;
    }
    vehicle.unloadTimerSeconds = 0;

    const extractedSurvivor = vehicle.carriedSurvivors.shift();
    if (!extractedSurvivor) {
      return;
    }

    missionState.rescuedSurvivorsCount += 1;
    const scoreGain = extractedSurvivor.isCaptain
      ? RESCUE_RULES.scorePerCaptainSurvivor
      : RESCUE_RULES.scorePerRegularSurvivor;
    missionState.score += scoreGain;

    const reachedMilestoneUpgrade =
      missionState.rescuedSurvivorsCount % RESCUE_RULES.extractedSurvivorsPerWeaponUpgrade === 0;
    const tacticalInterval = RESCUE_RULES.extractedSurvivorsPerTacticalChoice ?? 3;
    const shouldTriggerTacticalChoice =
      tacticalInterval > 0 && missionState.rescuedSurvivorsCount % tacticalInterval === 0;

    frameEvents.push({
      kind: 'survivor_extracted',
      isCaptain: extractedSurvivor.isCaptain,
      scoreGain,
      armorRepair: RESCUE_RULES.armorRepairPerExtractedSurvivor,
      shouldUpgradeWeapon: reachedMilestoneUpgrade,
      shouldTriggerTacticalChoice,
      positionX: insideExtractionPad.positionX,
      positionZ: insideExtractionPad.positionZ,
      padLabelZh: insideExtractionPad.labelZh,
    });
  }
}
