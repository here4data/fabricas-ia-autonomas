/** Audio sintetizado con Web Audio. Silencioso y sin errores si no hay AudioContext. */
type Onda = OscillatorType;

interface Nota {
  f0: number;
  f1?: number;
  dur: number;
  onda?: Onda;
  vol?: number;
  t?: number;
}

const EFECTOS: Record<string, Nota[] | "ruido" | "ruidoLargo"> = {
  blip: [{ f0: 660, dur: 0.05, onda: "square", vol: 0.15 }],
  entrar: [
    { f0: 392, dur: 0.08, onda: "square", vol: 0.15 },
    { f0: 523, dur: 0.08, onda: "square", vol: 0.15, t: 0.08 },
    { f0: 784, dur: 0.12, onda: "square", vol: 0.15, t: 0.16 },
  ],
  boing: [{ f0: 180, f1: 520, dur: 0.18, onda: "triangle", vol: 0.35 }],
  pop: [{ f0: 1400, f1: 500, dur: 0.07, onda: "square", vol: 0.15 }],
  fallo: [{ f0: 440, f1: 70, dur: 0.6, onda: "sawtooth", vol: 0.2 }],
  premio: [
    { f0: 523, dur: 0.09, onda: "square", vol: 0.15 },
    { f0: 659, dur: 0.09, onda: "square", vol: 0.15, t: 0.09 },
    { f0: 784, dur: 0.09, onda: "square", vol: 0.15, t: 0.18 },
    { f0: 1047, dur: 0.18, onda: "square", vol: 0.15, t: 0.27 },
  ],
  girar: [{ f0: 300, f1: 360, dur: 0.05, onda: "square", vol: 0.1 }],
  flipper: [{ f0: 140, f1: 90, dur: 0.05, onda: "square", vol: 0.15 }],
  bumper: [{ f0: 880, f1: 420, dur: 0.12, onda: "square", vol: 0.2 }],
  sling: [{ f0: 600, f1: 300, dur: 0.08, onda: "triangle", vol: 0.25 }],
  carril: [{ f0: 1046, dur: 0.08, onda: "sine", vol: 0.2 }],
  lanzar: [{ f0: 120, f1: 600, dur: 0.25, onda: "sawtooth", vol: 0.12 }],
  drenaje: [{ f0: 500, f1: 60, dur: 0.8, onda: "triangle", vol: 0.3 }],
  tilt: [{ f0: 90, dur: 0.5, onda: "sawtooth", vol: 0.2 }],
  disparo: "ruido",
  acierto: [{ f0: 1200, f1: 300, dur: 0.15, onda: "square", vol: 0.18 }],
  caida: [{ f0: 900, f1: 200, dur: 0.6, onda: "sine", vol: 0.2 }],
  ulular: [
    { f0: 380, f1: 340, dur: 0.22, onda: "sine", vol: 0.3 },
    { f0: 360, f1: 300, dur: 0.35, onda: "sine", vol: 0.3, t: 0.3 },
  ],
  huida: "ruidoLargo",
  finJuego: [
    { f0: 392, dur: 0.2, onda: "triangle", vol: 0.25 },
    { f0: 330, dur: 0.2, onda: "triangle", vol: 0.25, t: 0.2 },
    { f0: 262, dur: 0.4, onda: "triangle", vol: 0.25, t: 0.4 },
  ],
};

export class Sonido {
  private ctx: AudioContext | null = null;
  private maestro: GainNode | null = null;
  private ruido: AudioBuffer | null = null;
  private activos = new Set<AudioScheduledSourceNode>();
  private disponible = true;
  mute = false;

  /** Crear o reanudar el contexto; solo se llama dentro de un gesto real del usuario. */
  desbloquear(): void {
    if (!this.disponible) return;
    try {
      if (!this.ctx) {
        const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const C = w.AudioContext || w.webkitAudioContext;
        if (!C) {
          this.disponible = false;
          return;
        }
        this.ctx = new C();
        this.maestro = this.ctx.createGain();
        this.maestro.gain.value = this.mute ? 0 : 0.3;
        this.maestro.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => undefined);
      }
    } catch {
      this.ctx = null;
      this.maestro = null;
      this.disponible = false;
    }
  }

  setMute(m: boolean): void {
    this.mute = m;
    if (m) {
      for (const n of this.activos) {
        try {
          n.stop();
        } catch {
          /* ya detenido */
        }
      }
      this.activos.clear();
    }
    if (this.maestro) this.maestro.gain.value = m ? 0 : 0.3;
  }

  efecto(nombre: string): void {
    if (this.mute || !this.ctx || !this.maestro) return;
    const e = EFECTOS[nombre];
    if (!e) return;
    try {
      if (e === "ruido") this.ruidoCorto(0.12, 0.35, 2200);
      else if (e === "ruidoLargo") this.ruidoCorto(0.4, 0.12, 900);
      else for (const n of e) this.tono(n);
    } catch {
      /* audio best effort */
    }
  }

  private registrar(n: AudioScheduledSourceNode, extra: AudioNode[]): void {
    this.activos.add(n);
    n.onended = () => {
      this.activos.delete(n);
      try {
        n.disconnect();
        for (const x of extra) x.disconnect();
      } catch {
        /* nada */
      }
    };
  }

  private tono(n: Nota): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (n.t ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = n.onda ?? "square";
    o.frequency.setValueAtTime(n.f0, t);
    if (n.f1 !== undefined && n.f1 !== n.f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, n.f1), t + n.dur);
    const vol = n.vol ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
    o.connect(g);
    g.connect(this.maestro!);
    o.start(t);
    o.stop(t + n.dur + 0.03);
    this.registrar(o, [g]);
  }

  private ruidoCorto(dur: number, vol: number, corte: number): void {
    const ctx = this.ctx!;
    if (!this.ruido) {
      const len = Math.floor(ctx.sampleRate * 0.5);
      this.ruido = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.ruido.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < len; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        d[i] = (s / 0x3fffffff - 1) * 0.9;
      }
    }
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.ruido;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = corte;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.maestro!);
    src.start(t);
    src.stop(t + dur + 0.02);
    this.registrar(src, [f, g]);
  }
}
