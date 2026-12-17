import { mulberry32, type Cartucho, type Effect } from './core';

// Eight bars per cartridge, eight eighth-notes per bar. Zero is a rest.
const themes: Record<Cartucho, number[][]> = {
  callebravo: [
    [55, 0, 58, 60, 0, 55, 65, 63], [53, 0, 56, 60, 63, 0, 60, 56],
    [51, 58, 0, 60, 58, 55, 0, 53], [50, 0, 57, 60, 0, 57, 54, 0],
    [55, 58, 60, 0, 67, 65, 0, 63], [56, 60, 63, 0, 68, 65, 63, 0],
    [58, 0, 62, 65, 63, 60, 58, 0], [57, 54, 50, 0, 60, 57, 54, 0]
  ],
  acropop: [
    [69, 73, 0, 76, 78, 76, 0, 73], [66, 69, 73, 0, 76, 0, 73, 71],
    [67, 71, 74, 79, 0, 76, 74, 0], [68, 0, 71, 76, 80, 76, 71, 0],
    [73, 76, 81, 0, 76, 78, 81, 85], [74, 78, 0, 81, 86, 81, 78, 76],
    [71, 74, 76, 0, 79, 78, 74, 71], [68, 71, 76, 80, 0, 76, 71, 68]
  ],
  canicazo: [
    [62, 0, 65, 0, 69, 67, 0, 60], [58, 0, 62, 65, 67, 0, 65, 0],
    [55, 0, 58, 62, 65, 62, 0, 58], [57, 0, 61, 64, 0, 67, 64, 61],
    [62, 65, 0, 69, 72, 0, 69, 67], [63, 0, 67, 70, 74, 70, 0, 67],
    [65, 64, 60, 0, 57, 60, 64, 0], [61, 0, 64, 67, 69, 0, 64, 61]
  ]
};
const roots: Record<Cartucho, number[]> = {
  callebravo: [43, 41, 39, 38, 43, 44, 46, 38], acropop: [45, 42, 43, 40, 45, 50, 47, 40],
  canicazo: [38, 46, 43, 45, 38, 39, 41, 45]
};
const fx: Record<Effect, [number, number, number, boolean]> = {
  encendido: [46, 81, 0.34, false], menu: [66, 70, 0.065, false], insertar: [73, 49, 0.27, true],
  preparados: [65, 77, 0.20, false], fin: [76, 48, 0.40, false], salto: [48, 75, 0.11, false],
  golpe: [52, 34, 0.09, true], patada: [46, 26, 0.14, true], dano: [65, 32, 0.18, true],
  cura: [67, 88, 0.22, false], avance: [57, 78, 0.24, false], rebote: [52, 69, 0.09, false],
  globo: [85, 65, 0.065, true], escape: [65, 57, 0.09, false], combo: [74, 94, 0.18, false],
  oleada: [67, 91, 0.29, false], tirar: [54, 74, 0.12, false], choque: [88, 68, 0.045, true],
  canica: [76, 89, 0.12, false], ronda: [62, 84, 0.27, false], falta: [60, 39, 0.19, false]
};
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
type Voice = [AudioScheduledSourceNode, GainNode];

export class Audio8 {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private slots: (Voice | null)[] = [null, null, null, null];
  private stepNo = 0;
  private beat = 0;
  constructor(public muted: boolean) {}
  get voices() { return this.slots.filter(Boolean).length; }
  unlock(onReady?: () => void) {
    if (this.muted) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const length = Math.ceil(this.ctx.sampleRate * 0.35);
      this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      const random = mulberry32(0x633ed);
      for (let i = 0; i < length; i++) samples[i] = random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(onReady, () => { /* El navegador todavía no autorizó el sonido. */ });
    } else onReady?.();
  }
  private note(slot: number, from: number, to: number, time: number, vol: number) {
    const c = this.ctx;
    if (this.muted || !c || c.state !== 'running' || this.slots[slot]) return;
    const now = c.currentTime;
    let source: AudioScheduledSourceNode;
    if (slot === 3) {
      const noise = c.createBufferSource();
      noise.buffer = this.noise;
      source = noise;
    } else {
      const tone = c.createOscillator();
      tone.type = slot === 2 ? 'triangle' : 'square';
      tone.frequency.setValueAtTime(hz(from), now);
      tone.frequency.exponentialRampToValueAtTime(hz(to), now + time);
      source = tone;
    }
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + time);
    source.connect(gain);
    gain.connect(c.destination);
    this.slots[slot] = [source, gain];
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      this.slots[slot] = null;
    };
    source.start();
    source.stop(now + time);
  }
  effect(effect: Effect) {
    const [from, to, time, noise] = fx[effect];
    this.note(1, from, to, time, 0.075);
    if (noise) this.note(3, 0, 0, Math.min(time, 0.14), 0.095);
  }
  reset() { this.stepNo = this.beat = 0; }
  music(cart: Cartucho) {
    if (this.beat-- > 0) return;
    this.beat = (cart === 'callebravo' ? 9 : cart === 'acropop' ? 8 : 10) - 1;
    const bar = Math.floor(this.stepNo / 8);
    const step = this.stepNo % 8;
    const note = themes[cart][bar][step];
    if (note) this.note(0, note, note, 0.085, 0.044);
    if (step % 2 === 0) {
      const bass = roots[cart][bar] + (step === 4 ? 7 : step === 6 ? 12 : 0);
      this.note(2, bass, bass, 0.16, 0.067);
    }
    this.stepNo = (this.stepNo + 1) % 64;
  }
  silence() {
    if (!this.ctx) return;
    for (const v of this.slots) {
      if (v) {
        v[1].gain.cancelScheduledValues(this.ctx.currentTime);
        v[1].gain.setValueAtTime(0, this.ctx.currentTime);
        v[0].stop();
      }
    }
  }
}
