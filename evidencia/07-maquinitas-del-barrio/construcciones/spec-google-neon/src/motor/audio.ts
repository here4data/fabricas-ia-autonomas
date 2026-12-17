import type { IdCartucho } from '../nucleo/tipos';
import { createMulberry32 } from '../nucleo/prng';

export type TipoSfx =
  | 'encendido'
  | 'cursor'
  | 'confirmar'
  | 'volver'
  | 'insertar'
  | 'puno'
  | 'patada'
  | 'dano'
  | 'churro'
  | 'salto'
  | 'rebote'
  | 'pop'
  | 'pesado'
  | 'combo'
  | 'nube'
  | 'escape'
  | 'choque'
  | 'borde'
  | 'penalizacion'
  | 'victoria'
  | 'derrota';

// Frecuencias MIDI a Hz (A4 = 440)
function midiAHertz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Partituras originales de 128 pasos (8 compases de 16 semicorcheas; 0 = silencio)
// CALLE BRAVO: groove urbano en Re menor dorico
const MELODIA_CALLE_BRAVO: readonly number[] = [
  62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 60, 0, 62, 0, 0, 0,
  62, 0, 65, 0, 69, 0, 72, 0, 71, 0, 69, 67, 65, 0, 0, 0,
  67, 0, 69, 0, 72, 0, 71, 69, 67, 0, 65, 0, 62, 0, 0, 0,
  65, 0, 67, 0, 69, 0, 67, 0, 65, 0, 64, 0, 62, 0, 0, 0,
  74, 0, 72, 0, 69, 0, 72, 74, 72, 0, 69, 0, 67, 0, 0, 0,
  69, 0, 67, 0, 65, 0, 67, 69, 65, 0, 62, 0, 60, 0, 0, 0,
  62, 0, 65, 0, 67, 0, 69, 0, 71, 0, 69, 0, 67, 0, 65, 0,
  69, 0, 67, 0, 65, 0, 64, 0, 62, 0, 0, 0, 60, 0, 0, 0,
];

const BAJO_CALLE_BRAVO: readonly number[] = [
  50, 0, 50, 0, 53, 0, 50, 0, 48, 0, 50, 0, 53, 0, 55, 0,
  50, 0, 50, 0, 53, 0, 57, 0, 55, 0, 53, 0, 50, 0, 48, 0,
  55, 0, 55, 0, 57, 0, 55, 0, 53, 0, 50, 0, 48, 0, 50, 0,
  53, 0, 55, 0, 57, 0, 55, 0, 53, 0, 52, 0, 50, 0, 48, 0,
  50, 0, 53, 0, 57, 0, 53, 0, 55, 0, 53, 0, 50, 0, 48, 0,
  53, 0, 50, 0, 48, 0, 50, 0, 53, 0, 50, 0, 48, 0, 45, 0,
  50, 0, 53, 0, 55, 0, 57, 0, 55, 0, 53, 0, 50, 0, 53, 0,
  57, 0, 55, 0, 53, 0, 52, 0, 50, 0, 48, 0, 50, 0, 0, 0,
];

// ACRO-POP: feria nocturna saltarina en Fa mayor (8 compases originales)
const MELODIA_ACRO_POP: readonly number[] = [
  65, 0, 69, 0, 72, 0, 74, 0, 72, 0, 69, 0, 67, 0, 0, 0,
  67, 0, 70, 0, 74, 0, 72, 0, 70, 0, 69, 0, 65, 0, 0, 0,
  69, 0, 72, 0, 77, 0, 76, 0, 74, 0, 72, 0, 70, 0, 0, 0,
  72, 0, 70, 0, 69, 0, 67, 0, 65, 0, 0, 0, 72, 0, 0, 0,
  77, 0, 74, 0, 72, 0, 74, 0, 77, 0, 76, 0, 74, 0, 0, 0,
  74, 0, 72, 0, 70, 0, 72, 0, 74, 0, 72, 0, 69, 0, 0, 0,
  67, 0, 69, 0, 70, 0, 72, 0, 74, 0, 72, 0, 70, 0, 69, 0,
  67, 0, 70, 0, 69, 0, 67, 0, 65, 0, 0, 0, 0, 0, 0, 0,
];

const BAJO_ACRO_POP: readonly number[] = [
  53, 0, 0, 60, 53, 0, 0, 60, 55, 0, 0, 60, 55, 0, 0, 60,
  55, 0, 0, 62, 55, 0, 0, 62, 53, 0, 0, 60, 53, 0, 0, 57,
  57, 0, 0, 60, 53, 0, 0, 60, 58, 0, 0, 62, 58, 0, 0, 62,
  55, 0, 0, 60, 55, 0, 0, 58, 53, 0, 0, 60, 53, 0, 0, 0,
  53, 0, 0, 60, 58, 0, 0, 62, 53, 0, 0, 60, 58, 0, 0, 62,
  55, 0, 0, 60, 58, 0, 0, 62, 53, 0, 0, 60, 57, 0, 0, 60,
  55, 0, 0, 58, 55, 0, 0, 60, 58, 0, 0, 62, 57, 0, 0, 60,
  55, 0, 0, 60, 55, 0, 0, 58, 53, 0, 0, 60, 53, 0, 0, 0,
];

// CANICAZO: paseo de vereda en Sol mayor pentatonico (8 compases originales)
const MELODIA_CANICAZO: readonly number[] = [
  67, 0, 0, 71, 74, 0, 71, 0, 69, 0, 67, 0, 64, 0, 0, 0,
  67, 0, 0, 69, 71, 0, 74, 0, 76, 0, 74, 0, 71, 0, 0, 0,
  74, 0, 0, 76, 79, 0, 76, 0, 74, 0, 71, 0, 69, 0, 0, 0,
  71, 0, 69, 0, 67, 0, 64, 0, 67, 0, 0, 0, 0, 0, 0, 0,
  79, 0, 0, 76, 74, 0, 71, 0, 74, 0, 76, 0, 74, 0, 0, 0,
  71, 0, 0, 69, 67, 0, 69, 0, 71, 0, 69, 0, 67, 0, 0, 0,
  64, 0, 67, 0, 69, 0, 71, 0, 74, 0, 71, 0, 69, 0, 67, 0,
  69, 0, 71, 0, 69, 0, 67, 0, 67, 0, 0, 0, 0, 0, 0, 0,
];

const BAJO_CANICAZO: readonly number[] = [
  55, 0, 0, 0, 59, 0, 0, 0, 57, 0, 0, 0, 52, 0, 0, 0,
  55, 0, 0, 0, 57, 0, 0, 0, 59, 0, 0, 0, 55, 0, 0, 0,
  59, 0, 0, 0, 62, 0, 0, 0, 59, 0, 0, 0, 57, 0, 0, 0,
  57, 0, 0, 0, 55, 0, 0, 0, 55, 0, 0, 0, 50, 0, 0, 0,
  55, 0, 0, 0, 59, 0, 0, 0, 62, 0, 0, 0, 59, 0, 0, 0,
  57, 0, 0, 0, 55, 0, 0, 0, 52, 0, 0, 0, 55, 0, 0, 0,
  52, 0, 0, 0, 55, 0, 0, 0, 57, 0, 0, 0, 59, 0, 0, 0,
  57, 0, 0, 0, 50, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0,
];

interface CanalOsc {
  tipo: 'square' | 'triangle';
  osc: OscillatorNode | null;
  gain: GainNode | null;
}

interface CanalRuido {
  src: AudioBufferSourceNode | null;
  gain: GainNode | null;
}

export class MotorAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private mute: boolean;
  private readonly nodosActivos = new Set<AudioScheduledSourceNode>();

  // 4 canales fijos (invariante estricto <= 4 voces simultaneas)
  private readonly canalMelodia: CanalOsc = { tipo: 'square', osc: null, gain: null };
  private readonly canalSfx: CanalOsc = { tipo: 'square', osc: null, gain: null };
  private readonly canalBajo: CanalOsc = { tipo: 'triangle', osc: null, gain: null };
  private readonly canalRuido: CanalRuido = { src: null, gain: null };

  private temaActivo: IdCartucho | null = null;
  private pasoMusica = 0;
  private acumTicksMusica = 0;

  constructor(muteInicial: boolean) {
    this.mute = muteInicial;
  }

  estaEnMute(): boolean {
    return this.mute;
  }

  vocesActivas(): number {
    return this.nodosActivos.size;
  }

  fijarMute(valor: boolean): void {
    this.mute = valor;
    if (valor) {
      this.detenerTodo();
    }
  }

  private asegurarContexto(): AudioContext | null {
    if (this.mute) return null;
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      try {
        void this.ctx.resume();
      } catch {
        // Ignorar en entornos sin gesto previo
      }
    }
    return this.ctx;
  }

  private asegurarCanalOsc(canal: CanalOsc): { ctx: AudioContext; osc: OscillatorNode; gain: GainNode } | null {
    const ctx = this.asegurarContexto();
    if (!ctx) return null;
    if (canal.osc && canal.gain) {
      return { ctx, osc: canal.osc, gain: canal.gain };
    }
    if (this.nodosActivos.size >= 4) return null;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = canal.tipo;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        this.nodosActivos.delete(osc);
        if (canal.osc === osc) {
          canal.osc = null;
          canal.gain = null;
        }
      };
      osc.start();
      this.nodosActivos.add(osc);
      canal.osc = osc;
      canal.gain = gain;
      return { ctx, osc, gain };
    } catch {
      return null;
    }
  }

  private asegurarCanalRuido(): { ctx: AudioContext; src: AudioBufferSourceNode; gain: GainNode } | null {
    const ctx = this.asegurarContexto();
    if (!ctx) return null;
    if (this.canalRuido.src && this.canalRuido.gain) {
      return { ctx, src: this.canalRuido.src, gain: this.canalRuido.gain };
    }
    if (this.nodosActivos.size >= 4) return null;
    try {
      if (!this.noiseBuffer) {
        const len = Math.max(4096, Math.floor(ctx.sampleRate * 0.5));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        const rng = createMulberry32(0x5a17c3);
        for (let i = 0; i < len; i++) {
          data[i] = rng.next() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.onended = () => {
        this.nodosActivos.delete(src);
        if (this.canalRuido.src === src) {
          this.canalRuido.src = null;
          this.canalRuido.gain = null;
        }
      };
      src.start();
      this.nodosActivos.add(src);
      this.canalRuido.src = src;
      this.canalRuido.gain = gain;
      return { ctx, src, gain };
    } catch {
      return null;
    }
  }

  private pulsoOsc(
    canal: CanalOsc,
    freqInicial: number,
    freqFinal: number,
    duracion: number,
    volumen: number
  ): void {
    if (this.mute) return;
    const ch = this.asegurarCanalOsc(canal);
    if (!ch) return;
    const t = ch.ctx.currentTime;
    try {
      ch.osc.frequency.cancelScheduledValues(t);
      ch.osc.frequency.setValueAtTime(Math.max(40, freqInicial), t);
      if (freqFinal !== freqInicial) {
        ch.osc.frequency.linearRampToValueAtTime(Math.max(40, freqFinal), t + duracion);
      }
      ch.gain.gain.cancelScheduledValues(t);
      ch.gain.gain.setValueAtTime(volumen, t);
      ch.gain.gain.linearRampToValueAtTime(0.0001, t + duracion);
    } catch {
      // Ignorar errores de scheduling
    }
  }

  private pulsoRuido(duracion: number, volumen: number): void {
    if (this.mute) return;
    const ch = this.asegurarCanalRuido();
    if (!ch) return;
    const t = ch.ctx.currentTime;
    try {
      ch.gain.gain.cancelScheduledValues(t);
      ch.gain.gain.setValueAtTime(volumen, t);
      ch.gain.gain.linearRampToValueAtTime(0.0001, t + duracion);
    } catch {
      // Ignorar errores de scheduling
    }
  }

  iniciarMusica(cartucho: IdCartucho): void {
    this.temaActivo = cartucho;
    this.pasoMusica = 0;
    this.acumTicksMusica = 0;
  }

  detenerMusica(): void {
    this.temaActivo = null;
    this.detenerTodo();
  }

  detenerTodo(): void {
    const detenerNodo = (nodo: AudioScheduledSourceNode | null) => {
      if (!nodo) return;
      try {
        nodo.stop();
      } catch {
        // Ya detenido
      }
      try {
        nodo.disconnect();
      } catch {
        // Ignorar
      }
      this.nodosActivos.delete(nodo);
    };

    detenerNodo(this.canalMelodia.osc);
    this.canalMelodia.osc = null;
    this.canalMelodia.gain = null;

    detenerNodo(this.canalSfx.osc);
    this.canalSfx.osc = null;
    this.canalSfx.gain = null;

    detenerNodo(this.canalBajo.osc);
    this.canalBajo.osc = null;
    this.canalBajo.gain = null;

    detenerNodo(this.canalRuido.src);
    this.canalRuido.src = null;
    this.canalRuido.gain = null;

    this.nodosActivos.clear();
  }

  tickMusica(enPausa: boolean): void {
    if (this.mute || !this.temaActivo || enPausa) return;

    const ticksPorPaso =
      this.temaActivo === 'callebravo' ? 8 : this.temaActivo === 'acropop' ? 9 : 11;

    if (this.acumTicksMusica === 0) {
      const idx = this.pasoMusica % 128;
      const melodia =
        this.temaActivo === 'callebravo'
          ? MELODIA_CALLE_BRAVO
          : this.temaActivo === 'acropop'
            ? MELODIA_ACRO_POP
            : MELODIA_CANICAZO;
      const bajo =
        this.temaActivo === 'callebravo'
          ? BAJO_CALLE_BRAVO
          : this.temaActivo === 'acropop'
            ? BAJO_ACRO_POP
            : BAJO_CANICAZO;

      const notaM = melodia[idx];
      if (notaM > 0) {
        this.pulsoOsc(this.canalMelodia, midiAHertz(notaM), midiAHertz(notaM), 0.11, 0.05);
      }

      const notaB = bajo[idx];
      if (notaB > 0) {
        this.pulsoOsc(this.canalBajo, midiAHertz(notaB), midiAHertz(notaB), 0.14, 0.07);
      }

      if (this.temaActivo === 'callebravo' && idx % 8 === 4) {
        this.pulsoRuido(0.05, 0.035);
      } else if (this.temaActivo === 'acropop' && idx % 8 === 2) {
        this.pulsoRuido(0.03, 0.02);
      } else if (this.temaActivo === 'canicazo' && idx % 16 === 12) {
        this.pulsoRuido(0.03, 0.018);
      }

      this.pasoMusica = (this.pasoMusica + 1) % 128;
    }

    this.acumTicksMusica = (this.acumTicksMusica + 1) % ticksPorPaso;
  }

  sfx(tipo: TipoSfx, intensidad = 1): void {
    if (this.mute) return;
    switch (tipo) {
      case 'encendido':
        this.pulsoOsc(this.canalSfx, 523.25, 1046.5, 0.25, 0.08);
        this.pulsoOsc(this.canalBajo, 261.63, 523.25, 0.28, 0.07);
        break;
      case 'cursor':
        this.pulsoOsc(this.canalSfx, 660, 740, 0.045, 0.06);
        break;
      case 'confirmar':
        this.pulsoOsc(this.canalSfx, 520, 880, 0.09, 0.07);
        break;
      case 'volver':
        this.pulsoOsc(this.canalSfx, 440, 260, 0.08, 0.06);
        break;
      case 'insertar':
        this.pulsoOsc(this.canalSfx, 330, 660, 0.15, 0.07);
        this.pulsoRuido(0.06, 0.04);
        break;
      case 'puno':
        this.pulsoOsc(this.canalSfx, 300, 140, 0.07, 0.08);
        this.pulsoRuido(0.05, 0.06);
        break;
      case 'patada':
        this.pulsoOsc(this.canalSfx, 220, 90, 0.11, 0.09);
        this.pulsoRuido(0.09, 0.08);
        break;
      case 'dano':
        this.pulsoOsc(this.canalSfx, 180, 80, 0.15, 0.09);
        this.pulsoRuido(0.11, 0.07);
        break;
      case 'churro':
        this.pulsoOsc(this.canalSfx, 523, 1046, 0.14, 0.08);
        break;
      case 'salto':
        this.pulsoOsc(this.canalSfx, 260, 520, 0.09, 0.06);
        break;
      case 'rebote':
        this.pulsoOsc(this.canalSfx, 240, 560, 0.1, 0.07);
        break;
      case 'pop':
        this.pulsoOsc(this.canalSfx, 780, 1180, 0.06, 0.07);
        this.pulsoRuido(0.04, 0.05);
        break;
      case 'pesado':
        this.pulsoOsc(this.canalSfx, 340, 480, 0.08, 0.08);
        break;
      case 'combo':
        this.pulsoOsc(this.canalSfx, 660, 1320, 0.16, 0.09);
        break;
      case 'nube':
        this.pulsoOsc(this.canalSfx, 320, 160, 0.12, 0.07);
        this.pulsoRuido(0.08, 0.05);
        break;
      case 'escape':
        this.pulsoOsc(this.canalSfx, 400, 180, 0.14, 0.07);
        break;
      case 'choque': {
        const k = Math.max(0.3, Math.min(1, intensidad));
        this.pulsoOsc(this.canalSfx, 900 + k * 400, 620, 0.045, 0.04 + k * 0.04);
        break;
      }
      case 'borde':
        this.pulsoOsc(this.canalBajo, 220, 160, 0.05, 0.06);
        break;
      case 'penalizacion':
        this.pulsoOsc(this.canalSfx, 240, 120, 0.18, 0.08);
        break;
      case 'victoria':
        this.pulsoOsc(this.canalSfx, 523, 1046, 0.22, 0.08);
        break;
      case 'derrota':
        this.pulsoOsc(this.canalSfx, 310, 110, 0.28, 0.08);
        break;
    }
  }
}
