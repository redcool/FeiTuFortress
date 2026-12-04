/**
 * 《废土要塞》三总线混音与分层合成音效控制器（底层复用 FTCommonTools/audio-mixer）。
 * 原因：接入 WebAudioMixer 动态压限防削波 + 带通白噪声/频率包络双层合成，
 *       支持主/音乐/音效三总线音量本地持久化，零外部音频文件亦可输出扎实枪炮与爆炸打击感。
 */
import { WebAudioMixer } from '../../vendor/FTCommonTools/audio-mixer/WebAudioMixer.js';

const AUDIO_SETTINGS_STORAGE_KEY = 'feitu_fortress_audio_v1';

export class AudioSynthesizer {
  /**
   * 构造混音控制器、加载本地音量偏好并注册全部战场分层音效配方。
   * @param {{ ignoreStorage?: boolean }} [options] - 初始化选项。
   */
  constructor(options = {}) {
    this.ignoreStorage = Boolean(options.ignoreStorage);
    const saved = this.loadAudioSettings();
    this.mixer = new WebAudioMixer({
      masterVolume: saved.master,
      musicVolume: saved.music,
      effectsVolume: saved.effects,
      muted: saved.muted,
      maximumPolyphony: 18,
    });
    this.registerBattlefieldCues();
  }

  /**
   * 注册《废土要塞》全部枪炮、导弹、近战电锯、爆炸、营救与 BOSS 警报分层合成配方。
   * @returns {void}
   */
  registerBattlefieldCues() {
    this.mixer.registerEffectCue('machine_gun_fired', {
      cooldownMilliseconds: 45,
      volume: 0.24,
      pitchJitter: 0.1,
      fallbackSynth: {
        tone: { waveform: 'square', startFrequency: 310, endFrequency: 115, durationSeconds: 0.045, weight: 0.45 },
        noise: { filterType: 'bandpass', frequency: 1900, qFactor: 1.4, durationSeconds: 0.04, weight: 0.65 },
      },
    });
    this.mixer.registerEffectCue('explosive_fired', {
      cooldownMilliseconds: 80,
      volume: 0.42,
      pitchJitter: 0.07,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 210, endFrequency: 72, durationSeconds: 0.16, weight: 0.6 },
        noise: { filterType: 'lowpass', frequency: 900, qFactor: 1.0, durationSeconds: 0.14, weight: 0.55 },
      },
    });
    this.mixer.registerEffectCue('explosive_overcharged', {
      cooldownMilliseconds: 80,
      volume: 0.54,
      pitchJitter: 0.05,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 360, endFrequency: 65, durationSeconds: 0.24, weight: 0.7 },
        noise: { filterType: 'bandpass', frequency: 1100, qFactor: 0.9, durationSeconds: 0.2, weight: 0.65 },
      },
    });
    this.mixer.registerEffectCue('explosion', {
      cooldownMilliseconds: 55,
      volume: 0.58,
      pitchJitter: 0.09,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 120, endFrequency: 32, durationSeconds: 0.32, weight: 0.65 },
        noise: { filterType: 'lowpass', frequency: 520, qFactor: 0.8, durationSeconds: 0.34, weight: 0.85 },
      },
    });
    this.mixer.registerEffectCue('missile_salvo_fired', {
      cooldownMilliseconds: 90,
      volume: 0.48,
      pitchJitter: 0.06,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 460, endFrequency: 140, durationSeconds: 0.28, weight: 0.55 },
        noise: { filterType: 'bandpass', frequency: 2400, qFactor: 1.1, durationSeconds: 0.26, weight: 0.75 },
      },
    });
    this.mixer.registerEffectCue('melee_ram_impact', {
      cooldownMilliseconds: 70,
      volume: 0.52,
      pitchJitter: 0.1,
      fallbackSynth: {
        tone: { waveform: 'square', startFrequency: 175, endFrequency: 48, durationSeconds: 0.18, weight: 0.65 },
        noise: { filterType: 'highpass', frequency: 1300, qFactor: 1.2, durationSeconds: 0.15, weight: 0.65 },
      },
    });
    this.mixer.registerEffectCue('prison_destroyed', {
      cooldownMilliseconds: 90,
      volume: 0.48,
      pitchJitter: 0.04,
      fallbackSynth: {
        tone: { waveform: 'triangle', startFrequency: 280, endFrequency: 580, durationSeconds: 0.24, weight: 0.7 },
        noise: { filterType: 'lowpass', frequency: 750, qFactor: 0.9, durationSeconds: 0.22, weight: 0.5 },
      },
    });
    this.mixer.registerEffectCue('survivor_boarded', {
      cooldownMilliseconds: 50,
      volume: 0.34,
      pitchJitter: 0.04,
      fallbackSynth: {
        tone: { waveform: 'triangle', startFrequency: 580, endFrequency: 880, durationSeconds: 0.12, weight: 0.85 },
      },
    });
    this.mixer.registerEffectCue('survivor_extracted', {
      cooldownMilliseconds: 60,
      volume: 0.38,
      pitchJitter: 0.03,
      fallbackSynth: {
        tone: { waveform: 'sine', startFrequency: 660, endFrequency: 1080, durationSeconds: 0.16, weight: 0.9 },
      },
    });
    this.mixer.registerEffectCue('player_damaged', {
      cooldownMilliseconds: 90,
      volume: 0.46,
      pitchJitter: 0.08,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 145, endFrequency: 52, durationSeconds: 0.22, weight: 0.65 },
        noise: { filterType: 'bandpass', frequency: 950, qFactor: 1.3, durationSeconds: 0.18, weight: 0.6 },
      },
    });
    this.mixer.registerEffectCue('boss_activated', {
      cooldownMilliseconds: 200,
      volume: 0.52,
      pitchJitter: 0.02,
      fallbackSynth: {
        tone: { waveform: 'square', startFrequency: 190, endFrequency: 82, durationSeconds: 0.48, weight: 0.75 },
        noise: { filterType: 'lowpass', frequency: 480, qFactor: 1.0, durationSeconds: 0.4, weight: 0.45 },
      },
    });
    this.mixer.registerEffectCue('boss_enraged', {
      cooldownMilliseconds: 200,
      volume: 0.58,
      pitchJitter: 0.02,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 280, endFrequency: 74, durationSeconds: 0.52, weight: 0.8 },
        noise: { filterType: 'bandpass', frequency: 820, qFactor: 0.9, durationSeconds: 0.48, weight: 0.6 },
      },
    });
    this.mixer.registerEffectCue('tactical_upgrade_chosen', {
      cooldownMilliseconds: 80,
      volume: 0.42,
      pitchJitter: 0.02,
      fallbackSynth: {
        tone: { waveform: 'triangle', startFrequency: 520, endFrequency: 1040, durationSeconds: 0.24, weight: 0.9 },
      },
    });
    this.mixer.registerEffectCue('route_gates_opened', {
      cooldownMilliseconds: 120,
      volume: 0.36,
      pitchJitter: 0.02,
      fallbackSynth: {
        tone: { waveform: 'sine', startFrequency: 340, endFrequency: 760, durationSeconds: 0.28, weight: 0.85 },
      },
    });
    this.mixer.registerEffectCue('mission_victory', {
      cooldownMilliseconds: 200,
      volume: 0.5,
      pitchJitter: 0,
      fallbackSynth: {
        tone: { waveform: 'triangle', startFrequency: 523, endFrequency: 1046, durationSeconds: 0.52, weight: 0.9 },
      },
    });
    this.mixer.registerEffectCue('mission_defeat', {
      cooldownMilliseconds: 200,
      volume: 0.5,
      pitchJitter: 0,
      fallbackSynth: {
        tone: { waveform: 'sawtooth', startFrequency: 210, endFrequency: 64, durationSeconds: 0.52, weight: 0.8 },
        noise: { filterType: 'lowpass', frequency: 420, qFactor: 1.0, durationSeconds: 0.42, weight: 0.5 },
      },
    });
  }

  /**
   * 在首次用户交互时解锁音频上下文。
   * @returns {void}
   */
  unlockAudio() {
    this.mixer.unlock();
  }

  /**
   * 切换静音开关并持久化设置。
   * @returns {boolean} 最新静音状态。
   */
  toggleMute() {
    const muted = this.mixer.toggleMute();
    this.saveAudioSettings();
    return muted;
  }

  /**
   * 读取当前三总线音量与静音设置。
   * @returns {{ master: number, music: number, effects: number, muted: boolean }}
   */
  getVolumeSettings() {
    return {
      master: this.mixer.volumes.master,
      music: this.mixer.volumes.music,
      effects: this.mixer.volumes.effects,
      muted: this.mixer.muted,
    };
  }

  /**
   * 更新主/音乐/音效三总线音量并写入本地存储。
   * @param {{ master?: number, music?: number, effects?: number }} nextVolumes - 局部或全量音量设置。
   * @returns {{ master: number, music: number, effects: number, muted: boolean }}
   */
  setVolumeSettings(nextVolumes) {
    this.mixer.setVolumes(nextVolumes);
    this.saveAudioSettings();
    return this.getVolumeSettings();
  }

  /**
   * 将游戏领域事件映射为对应混音器音效条目。
   * @param {Record<string, any>} domainEvent - 领域事件。
   * @returns {void}
   */
  handleDomainEvent(domainEvent) {
    if (domainEvent.kind === 'explosive_fired') {
      this.mixer.playEffect(domainEvent.overcharged ? 'explosive_overcharged' : 'explosive_fired');
      return;
    }
    if (domainEvent.kind === 'mission_finished') {
      this.mixer.playEffect(
        domainEvent.outcome === 'victory' ? 'mission_victory' : 'mission_defeat',
      );
      return;
    }
    this.mixer.playEffect(domainEvent.kind);
  }

  /**
   * 从 localStorage 加载三总线音量设置。
   * @returns {{ master: number, music: number, effects: number, muted: boolean }}
   */
  loadAudioSettings() {
    const defaults = { master: 0.85, music: 0.45, effects: 0.9, muted: false };
    if (this.ignoreStorage) {
      return defaults;
    }
    try {
      const raw = globalThis.localStorage?.getItem(AUDIO_SETTINGS_STORAGE_KEY);
      if (!raw) {
        return defaults;
      }
      const parsed = JSON.parse(raw);
      return {
        master: Number.isFinite(parsed.master) ? parsed.master : defaults.master,
        music: Number.isFinite(parsed.music) ? parsed.music : defaults.music,
        effects: Number.isFinite(parsed.effects) ? parsed.effects : defaults.effects,
        muted: Boolean(parsed.muted),
      };
    } catch {
      return defaults;
    }
  }

  /**
   * 持久化三总线音量设置至 localStorage。
   * @returns {void}
   */
  saveAudioSettings() {
    if (this.ignoreStorage) {
      return;
    }
    try {
      globalThis.localStorage?.setItem(
        AUDIO_SETTINGS_STORAGE_KEY,
        JSON.stringify(this.getVolumeSettings()),
      );
    } catch {
      // 无痕模式或存储受限时静默降级。
    }
  }
}
