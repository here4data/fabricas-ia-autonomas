type AudioCtor = new () => AudioContext;

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private mute = false;
  private unlocked = false;
  private unavailable = false;
  private readonly activeSources = new Set<AudioScheduledSourceNode>();
  private readonly ctorOverride?: AudioCtor | null;

  constructor(ctorOverride?: AudioCtor | null) {
    this.ctorOverride = ctorOverride;
  }

  public isMuted(): boolean {
    return this.mute;
  }

  public setMuted(muted: boolean): void {
    this.mute = Boolean(muted);
    if (this.mute) {
      this.stopAllActiveNodes();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.mute);
    return this.mute;
  }

  public unlock(): void {
    this.unlocked = true;
    if (this.mute || this.unavailable) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        void ctx.resume();
      } catch {
        // Ignorar bloqueo de autoplay
      }
    }
  }

  public stopAllActiveNodes(): void {
    for (const node of this.activeSources) {
      try {
        node.stop();
      } catch {
        // Nodo ya detenido
      }
      try {
        node.disconnect();
      } catch {
        // Nodo ya desconectado
      }
    }
    this.activeSources.clear();
  }

  private ensureContext(): AudioContext | null {
    if (this.mute || this.unavailable || !this.unlocked) return null;
    if (this.ctx) return this.ctx;
    try {
      let Ctor: AudioCtor | undefined;
      if (this.ctorOverride !== undefined) {
        Ctor = this.ctorOverride ?? undefined;
      } else if (typeof window !== 'undefined') {
        const w = window as unknown as {
          AudioContext?: AudioCtor;
          webkitAudioContext?: AudioCtor;
        };
        Ctor = w.AudioContext ?? w.webkitAudioContext;
      }
      if (!Ctor) {
        this.unavailable = true;
        return null;
      }
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      this.unavailable = true;
      return null;
    }
  }

  private trackSource(node: AudioScheduledSourceNode): void {
    this.activeSources.add(node);
    node.onended = () => {
      this.activeSources.delete(node);
      try {
        node.disconnect();
      } catch {
        // Ignorar
      }
    };
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    peakGain: number,
    delaySec = 0
  ): void {
    if (this.mute) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
      gain.gain.setValueAtTime(peakGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.trackSource(osc);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    } catch {
      // Fallo silencioso ante entorno de audio limitado
    }
  }

  private playNoise(durationSec: number, filterType: BiquadFilterType, startHz: number, endHz: number, peakGain: number): void {
    if (this.mute) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const frames = Math.max(1, Math.floor(sampleRate * durationSec));
      const buffer = ctx.createBuffer(1, frames, sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 0x51a7c0de;
      for (let i = 0; i < frames; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = (seed / 2147483648) - 1;
      }
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(40, startHz), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), now + durationSec);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(peakGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.trackSource(src);
      src.start(now);
      src.stop(now + durationSec + 0.01);
    } catch {
      // Fallo silencioso
    }
  }

  public playUiClick(): void {
    if (this.mute) return;
    this.playTone('triangle', 520, 780, 0.045, 0.08);
  }

  public playBoing(dNorm = 0.5): void {
    if (this.mute) return;
    const clamped = Math.max(0, Math.min(1, dNorm));
    this.playTone('sine', 190 + clamped * 60, 380 + clamped * 140, 0.12, 0.12);
    this.playTone('triangle', 260 + clamped * 70, 520 + clamped * 150, 0.1, 0.06);
  }

  public playPop(rowIndex = 0): void {
    if (this.mute) return;
    const pitch = rowIndex === 0 ? 740 : rowIndex === 1 ? 600 : 480;
    this.playNoise(0.065, 'bandpass', 1200, 700, 0.11);
    this.playTone('sine', pitch, 180, 0.07, 0.09);
  }

  public playFall(): void {
    if (this.mute) return;
    this.playTone('sawtooth', 420, 95, 0.32, 0.09);
  }

  public playBonus(): void {
    if (this.mute) return;
    this.playTone('square', 523.25, 523.25, 0.07, 0.06, 0);
    this.playTone('square', 659.25, 659.25, 0.07, 0.06, 0.075);
    this.playTone('square', 783.99, 880, 0.1, 0.07, 0.15);
  }

  public playFlipper(): void {
    if (this.mute) return;
    this.playTone('triangle', 140, 310, 0.06, 0.1);
  }

  public playPlunger(charge = 0.5): void {
    if (this.mute) return;
    this.playTone('triangle', 110, 220 + charge * 120, 0.08, 0.1);
  }

  public playBumper(): void {
    if (this.mute) return;
    this.playTone('sine', 880, 440, 0.09, 0.11);
  }

  public playSlingshot(): void {
    if (this.mute) return;
    this.playTone('sine', 620, 300, 0.08, 0.09);
  }

  public playTilt(): void {
    if (this.mute) return;
    this.playTone('sawtooth', 130, 85, 0.25, 0.11);
  }

  public playShot(): void {
    if (this.mute) return;
    this.playNoise(0.095, 'lowpass', 1800, 220, 0.15);
  }

  public playBrumaRetrieve(): void {
    if (this.mute) return;
    this.playTone('triangle', 660, 660, 0.09, 0.08, 0);
    this.playTone('triangle', 880, 940, 0.14, 0.09, 0.095);
  }

  public playBrumaShrug(): void {
    if (this.mute) return;
    this.playTone('sine', 390, 290, 0.26, 0.09);
  }
}
