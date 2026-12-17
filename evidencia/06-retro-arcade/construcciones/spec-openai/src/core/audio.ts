import { mulberry32 } from './rng.ts';
import type { Sonido } from './types.ts';

const tonos: Record<Sonido, [OscillatorType, number, number, number]> = {
  giro: ['triangle', 185, 310, .08],
  salto: ['triangle', 160, 570, .22],
  pop: ['square', 490, 210, .07],
  fallo: ['sawtooth', 320, 55, .38],
  premio: ['sine', 465, 930, .30],
  flipper: ['triangle', 240, 100, .06],
  lanzar: ['triangle', 95, 290, .17],
  bumper: ['sine', 615, 335, .16],
  tilt: ['square', 160, 82, .28],
  tiro: ['triangle', 280, 90, .10],
  acierto: ['triangle', 650, 985, .20],
  buho: ['sine', 270, 182, .40],
};

export class AudioArcade {
  mute = false;
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private readonly voces = new Set<AudioScheduledSourceNode>();
  private readonly ruido: () => number;
  private reanudando = false;
  private fallido = false;

  constructor(seed: number, private readonly avisar: (visible: boolean) => void) {
    this.ruido = mulberry32(seed ^ 0x23495711);
  }

  gesto() {
    if (this.mute || this.reanudando || this.fallido) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.bus = this.ctx.createGain();
        this.bus.gain.value = .34;
        this.bus.connect(this.ctx.destination);
      } catch {
        this.fallido = true;
        this.avisar(true);
        return;
      }
    }
    if (this.ctx.state === 'running') {
      this.avisar(false);
    } else {
      this.reanudando = true;
      void this.ctx.resume().then(
        () => this.avisar(this.ctx?.state !== 'running'),
        () => this.avisar(true),
      ).finally(() => { this.reanudando = false; });
    }
  }

  emitir(nombre: Sonido) {
    const ctx = this.ctx;
    if (this.mute || !ctx || ctx.state !== 'running' || !this.bus) return;
    const [tipo, f0, f1, dur] = tonos[nombre];
    const t = ctx.currentTime;
    const envolvente = ctx.createGain();
    envolvente.gain.setValueAtTime(.001, t);
    envolvente.gain.linearRampToValueAtTime(.25, t + .012);
    envolvente.gain.exponentialRampToValueAtTime(.001, t + dur);
    envolvente.connect(this.bus);
    const osc = ctx.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    osc.connect(envolvente);
    this.voz(osc, t, dur, () => envolvente.disconnect());
    if (nombre === 'tiro' || nombre === 'pop') {
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .06), ctx.sampleRate);
      const datos = buffer.getChannelData(0);
      for (let i = 0; i < datos.length; i++) datos[i] = (2 * this.ruido() - 1) * .3 * (1 - i / datos.length);
      const ruido = ctx.createBufferSource();
      ruido.buffer = buffer;
      ruido.connect(envolvente);
      this.voz(ruido, t, .06);
    }
  }

  private voz(nodo: AudioScheduledSourceNode, t: number, dur: number, limpiar?: () => void) {
    this.voces.add(nodo);
    nodo.onended = () => {
      nodo.disconnect();
      limpiar?.();
      this.voces.delete(nodo);
    };
    nodo.start(t);
    nodo.stop(t + dur);
  }

  cortar() {
    for (const nodo of this.voces) {
      nodo.disconnect();
      nodo.stop();
    }
    this.voces.clear();
  }

  alternar() {
    this.mute = !this.mute;
    if (this.mute) this.cortar();
  }
}
