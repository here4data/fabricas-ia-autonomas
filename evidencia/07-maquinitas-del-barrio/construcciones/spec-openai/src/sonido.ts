import type { Cartucho, Evento } from './core';

type Voz = { fuente: AudioScheduledSourceNode; osc?: OscillatorNode; gain: GainNode };
const musica: Record<Cartucho, number[][]> = {
  callebravo: [[45,57,0,60],[45,64,62,0],[43,55,0,58],[43,62,60,0],[48,60,0,67],[48,65,64,0],[41,53,57,0],[43,58,55,52]],
  acropop: [[62,65,69,74],[60,64,67,72],[58,62,65,70],[57,60,64,69],[62,67,71,74],[64,67,72,76],[58,62,67,74],[57,61,65,69]],
  canicazo: [[48,0,55,50],[51,58,0,55],[46,0,53,48],[50,57,0,53],[43,55,0,58],[44,56,53,0],[46,50,58,0],[47,54,59,0]],
};
const fx: Record<Evento['tipo'] | 'enciende', [number, number, number, number]> = {
  ataque: [3, 0, 0, .04],
  golpe: [3, 0, 0, .085], dano: [3, 0, 0, .18], baja: [1, 270, 110, .17], cura: [1, 480, 820, .22],
  salto: [1, 270, 690, .15], rebote: [1, 200, 450, .10], pop: [1, 920, 370, .09], escape: [1, 550, 160, .16],
  tiro: [3, 0, 0, .13], choque: [1, 440, 330, .05], saca: [1, 380, 730, .13], bono: [1, 550, 1000, .23],
  fase: [1, 420, 690, .20], fin: [1, 520, 230, .35], enciende: [1, 330, 660, .22],
};
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Sonido {
  private ctx: AudioContext | null = null;
  private canales: (Voz | null)[] = [null, null, null, null];
  private silencio: boolean;
  private inicioPendiente = true;
  private golpeHasta = 0;

  constructor(mute: boolean) {
    this.silencio = mute;
    if (mute) this.inicioPendiente = false;
  }
  get voces() { return this.canales.filter(Boolean).length; }
  alCargar() {
    const n: Navigator & { getAutoplayPolicy?: (tipo: 'audiocontext') => string } = navigator;
    if (n.getAutoplayPolicy?.('audiocontext') === 'allowed') this.activar(true);
  }
  activar(autoplay = false) {
    if (this.silencio || (!autoplay && navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'running') {
      this.encender();
    } else {
      void this.ctx.resume().then(() => this.encender(), () => {
        // Otro gesto puede autorizar el audio; el juego no depende de él.
      });
    }
  }
  private encender() {
    if (this.inicioPendiente && !this.silencio) {
      this.inicioPendiente = false;
      this.efecto('enciende');
    }
  }
  mute(s: boolean) {
    this.silencio = s;
    if (s) this.detener();
  }
  private voz(n: number) {
    const ctx = this.ctx;
    if (this.silencio || ctx?.state !== 'running') return null;
    const vieja = this.canales[n];
    if (vieja) return this.detenidas.has(vieja) ? null : vieja;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    let voz: Voz;
    if (n < 3) {
      const osc = ctx.createOscillator();
      osc.type = n < 2 ? 'square' : 'triangle';
      voz = { fuente: osc, osc, gain };
    } else {
      const fuente = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const ruido = buffer.getChannelData(0);
      for (let i = 0; i < ruido.length; i++) ruido[i] = Math.random() * 2 - 1;
      fuente.buffer = buffer;
      fuente.loop = true;
      voz = { fuente, gain };
    }
    voz.fuente.connect(gain);
    voz.fuente.onended = () => {
      if (this.canales[n] === voz) this.canales[n] = null;
      voz.fuente.disconnect();
      gain.disconnect();
    };
    this.canales[n] = voz;
    voz.fuente.start();
    return voz;
  }
  private nota(n: number, a: number, b: number, duracion: number, volumen: number) {
    const ctx = this.ctx;
    const voz = this.voz(n);
    if (!ctx || !voz) return;
    const t = ctx.currentTime;
    const f = voz.osc?.frequency;
    f?.cancelScheduledValues(t);
    f?.setValueAtTime(a, t);
    f?.linearRampToValueAtTime(b, t + duracion);
    const g = voz.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(volumen, t + .006);
    g.linearRampToValueAtTime(0, t + duracion);
  }
  efecto(k: Evento['tipo'] | 'enciende') {
    const [n, a, b, d] = fx[k];
    this.nota(n, a, b, d, n === 3 ? .053 : .04);
    if (n === 1 && this.ctx) this.golpeHasta = this.ctx.currentTime + d;
  }
  paso(c: Cartucho, tick: number) {
    const unidad = c === 'acropop' ? 20 : c === 'canicazo' ? 15 : 17;
    if ((tick - 1) % unidad !== 0) return;
    const x = Math.floor((tick - 1) / unidad) % 32;
    const compas = musica[c][Math.floor(x / 4)];
    const nota = compas[x % 4];
    if (nota) this.nota(0, hz(nota), hz(nota), .19, .018);
    if (x % 2 === 0) this.nota(2, hz(compas[0] - 14 + x % 4), hz(compas[0] - 14 + x % 4), .23, .028);
    if (x % 4 === 2 && this.ctx && this.ctx.currentTime >= this.golpeHasta) this.nota(1, hz(compas[0] + 12), hz(compas[0] + 12), .13, .012);
  }
  callar() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.canales) {
      v?.gain.gain.cancelScheduledValues(t);
      v?.gain.gain.setValueAtTime(0, t);
    }
  }
  detener() {
    this.callar();
    for (const voz of this.canales) {
      if (voz && !this.detenidas.has(voz)) {
        this.detenidas.add(voz);
        voz.fuente.stop();
      }
    }
  }
  private detenidas = new WeakSet<Voz>();
}
