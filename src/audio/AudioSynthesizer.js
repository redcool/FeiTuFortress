/**
 * 《废土要塞》领域音效映射层（底层复用 FTCommonTools/procedural-audio）。
 * 原因：将废土战斗、过载重炮、营救与撤离事件映射为合成音参数，不重复编写 WebAudio 底层管理。
 */
import { ProceduralAudioEngine } from '../../vendor/FTCommonTools/procedural-audio/ProceduralAudio.js';

export class AudioSynthesizer {
  /**
   * 构造音效映射层并持有通用程序化音频引擎。
   */
  constructor() {
    this.audioEngine = new ProceduralAudioEngine();
  }

  /**
   * 在首次用户交互时解锁音频上下文。
   * @returns {void}
   */
  unlockAudio() {
    this.audioEngine.unlock();
  }

  /**
   * 切换静音开关并返回最新静音状态。
   * @returns {boolean} 是否静音。
   */
  toggleMute() {
    return this.audioEngine.toggleMute();
  }

  /**
   * 将游戏领域事件映射为对应合成音效。
   * @param {Record<string, any>} domainEvent - 领域事件。
   * @returns {void}
   */
  handleDomainEvent(domainEvent) {
    if (domainEvent.kind === 'machine_gun_fired') {
      this.audioEngine.playTone({
        startFrequency: 340,
        endFrequency: 140,
        durationSeconds: 0.045,
        waveform: 'square',
        peakGain: 0.025,
      });
    } else if (domainEvent.kind === 'explosive_fired') {
      this.audioEngine.playTone({
        startFrequency: domainEvent.overcharged ? 320 : 210,
        endFrequency: domainEvent.overcharged ? 115 : 85,
        durationSeconds: domainEvent.overcharged ? 0.19 : 0.14,
        waveform: 'sawtooth',
        peakGain: domainEvent.overcharged ? 0.07 : 0.055,
      });
    } else if (domainEvent.kind === 'explosion') {
      this.audioEngine.playTone({
        startFrequency: 135,
        endFrequency: 38,
        durationSeconds: 0.28,
        waveform: 'sawtooth',
        peakGain: 0.085,
      });
    } else if (domainEvent.kind === 'prison_destroyed') {
      this.audioEngine.playTone({
        startFrequency: 260,
        endFrequency: 520,
        durationSeconds: 0.22,
        waveform: 'triangle',
        peakGain: 0.065,
      });
    } else if (domainEvent.kind === 'survivor_boarded') {
      this.audioEngine.playTone({
        startFrequency: 580,
        endFrequency: 880,
        durationSeconds: 0.11,
        waveform: 'triangle',
        peakGain: 0.055,
      });
    } else if (domainEvent.kind === 'survivor_extracted') {
      this.audioEngine.playTone({
        startFrequency: 660,
        endFrequency: 1040,
        durationSeconds: 0.14,
        waveform: 'sine',
        peakGain: 0.06,
      });
    } else if (domainEvent.kind === 'player_damaged') {
      this.audioEngine.playTone({
        startFrequency: 150,
        endFrequency: 62,
        durationSeconds: 0.2,
        waveform: 'sawtooth',
        peakGain: 0.075,
      });
    } else if (domainEvent.kind === 'boss_activated') {
      this.audioEngine.playTone({
        startFrequency: 190,
        endFrequency: 95,
        durationSeconds: 0.45,
        waveform: 'square',
        peakGain: 0.07,
      });
    } else if (domainEvent.kind === 'tactical_upgrade_chosen') {
      this.audioEngine.playTone({
        startFrequency: 520,
        endFrequency: 980,
        durationSeconds: 0.22,
        waveform: 'triangle',
        peakGain: 0.065,
      });
    } else if (domainEvent.kind === 'missile_salvo_fired') {
      this.audioEngine.playTone({
        startFrequency: 420,
        endFrequency: 160,
        durationSeconds: 0.26,
        waveform: 'sawtooth',
        peakGain: 0.075,
      });
    } else if (domainEvent.kind === 'melee_ram_impact') {
      this.audioEngine.playTone({
        startFrequency: 185,
        endFrequency: 55,
        durationSeconds: 0.16,
        waveform: 'square',
        peakGain: 0.08,
      });
    } else if (domainEvent.kind === 'route_gates_opened') {
      this.audioEngine.playTone({
        startFrequency: 340,
        endFrequency: 720,
        durationSeconds: 0.25,
        waveform: 'sine',
        peakGain: 0.055,
      });
    } else if (domainEvent.kind === 'mission_finished') {
      this.audioEngine.playTone({
        startFrequency: domainEvent.outcome === 'victory' ? 523 : 220,
        endFrequency: domainEvent.outcome === 'victory' ? 1046 : 72,
        durationSeconds: 0.48,
        waveform: domainEvent.outcome === 'victory' ? 'triangle' : 'sawtooth',
        peakGain: 0.075,
      });
    }
  }
}
