import { banda, cartel, disco, forma, texto, trazo } from '../core/dibujo.ts';
import { clamp, type Emitir, type Entrada, type Juego, type Preferencias, type Punto } from '../core/types.ts';

const largo = 84;
const yPivote = 540;
const piso = 592;
const lado = 8;
type Fase = 'intro' | 'jugando' | 'transicion' | 'fin';
type Acrobata = Punto & { vx: number; vy: number; enVuelo: boolean };
type Globo = { x: number; vivo: boolean };

export function impulso(d: number, v: number) {
  d = clamp(d, 0, 1);
  return { vy: 12 + 4 * d + .25 * clamp(v, 0, 16), angulo: 6 + 14 * d };
}

const modelos = [
  { y: 110, puntos: 10, direccion: 1, color: '#ff526e', simbolo: '◆' },
  { y: 188, puntos: 5, direccion: -1, color: '#64a8ff', simbolo: '−' },
  { y: 264, puntos: 2, direccion: 1, color: '#ffe3a0', simbolo: '+' },
] as const;
const globos = (): Globo[] => Array.from({ length: 8 }, (_, i) => ({ x: 85 + 90 * i, vivo: true }));
const modulo = (x: number) => ((x % 800) + 800) % 800;

function cercaDelSegmento(ax: number, ay: number, bx: number, by: number, radio: number) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return (ax + t * dx) ** 2 + (ay + t * dy) ** 2 <= radio * radio;
}

export class Circo implements Juego {
  pausado = false;
  puntaje = 0;
  private fase: Fase = 'intro';
  private vidas = 5;
  private nivel = 1;
  private pivoteX = 400;
  private receptor = -1;
  private inclinacion = -1;
  private apoyo = 1;
  private frio = 0;
  private reloj = 30;
  private filaPendiente: number | null = null;
  private mascara = 0;
  private cinta: Array<Punto & { edad: number }> = [];
  private acrobatas: Acrobata[] = [];
  private readonly filas = modelos.map(modelo => ({ ...modelo, globos: globos() }));

  constructor(private readonly sonar: Emitir) { this.rearmar(); }

  get terminado() { return this.fase === 'fin'; }

  private superficie(x: number) {
    return yPivote - 12 * this.inclinacion * ((x - this.pivoteX) / largo);
  }

  private apoyar(a: Acrobata) {
    a.x = this.pivoteX + this.apoyo * largo;
    a.y = this.superficie(a.x) - lado;
  }

  private rearmar() {
    this.receptor = this.inclinacion = -1;
    this.apoyo = 1;
    this.frio = 0;
    this.cinta = [];
    this.acrobatas = [
      { x: this.pivoteX - largo, y: 310, vx: 0, vy: 0, enVuelo: true },
      { x: 0, y: 0, vx: 0, vy: 0, enVuelo: false },
    ];
    this.apoyar(this.acrobatas[1]);
  }

  destroy() { this.cinta = []; }

  estado() {
    return {
      fase: this.pausado ? 'pausa' as const : this.fase, puntaje: this.puntaje, vidas: this.vidas,
      nivel: this.nivel, pivoteX: this.pivoteX, orientacion: this.receptor < 0 ? 'izq' as const : 'der' as const,
      acrobatas: this.acrobatas.map(a => ({ ...a })),
      filas: this.filas.map(({ puntos, direccion, globos }) => ({ puntos, direccion, globos: globos.map(g => ({ ...g })) })),
    };
  }

  private terminarTransicion() {
    if (this.filaPendiente !== null) {
      const fila = this.filas[this.filaPendiente];
      fila.globos = globos();
      const volador = this.acrobatas.find(a => a.enVuelo)!;
      if (Math.abs(volador.y - fila.y) < 22) volador.y = fila.y + (volador.vy >= 0 ? 23 : -23);
      this.filaPendiente = null;
    } else {
      this.rearmar();
    }
    this.fase = 'jugando';
  }

  fixture(nombre: string, f?: number, i?: number) {
    if (this.terminado || this.pausado) return;
    if (nombre === 'dejarUno') {
      if (f !== undefined) this.filas[f]?.globos.forEach((g, n) => { g.vivo = n === 0; });
      return;
    }
    if (this.fase === 'transicion') this.terminarTransicion();
    this.fase = 'jugando';
    this.inclinacion = this.receptor;
    this.apoyo = -this.receptor;
    this.apoyar(this.acrobatas.find(a => !a.enVuelo)!);
    const a = this.acrobatas.find(a => a.enVuelo)!;
    if (nombre === 'recepcion') {
      const x = this.pivoteX + this.receptor * largo * .85;
      Object.assign(a, { x, y: this.superficie(x) - lado - 1, vx: 0, vy: 3 });
    } else if (nombre === 'caida') {
      Object.assign(a, { x: 20, y: piso - lado - 1, vx: 0, vy: 3 });
    } else if (nombre === 'globo' && f !== undefined && i !== undefined) {
      const fila = this.filas[f];
      const g = fila?.globos[i];
      if (g) Object.assign(a, { x: g.x, y: fila.y + 18, vx: 0, vy: -3 });
    }
  }

  update(e: Entrada) {
    if (this.pausado || this.terminado) return;
    if (this.fase === 'transicion') {
      if (--this.reloj <= 0) this.terminarTransicion();
      return;
    }
    const volador = this.acrobatas.find(a => a.enVuelo)!;
    const espera = this.acrobatas.find(a => !a.enVuelo)!;
    if (e.puntero) this.pivoteX = e.puntero.x;
    this.pivoteX = clamp(this.pivoteX + (Number(e.held.has('der')) - Number(e.held.has('izq'))) * 7, 100, 700);
    if (this.frio > 0) this.frio--;
    if (e.pressed.has('girar') && !this.frio) {
      this.receptor *= -1;
      this.frio = 12;
      this.sonar('giro');
    }
    this.inclinacion += clamp(this.receptor - this.inclinacion, -.25, .25);
    this.apoyo += clamp(-this.receptor - this.apoyo, -.25, .25);
    this.apoyar(espera);
    if (this.fase === 'intro') {
      if (--this.reloj <= 0) this.fase = 'jugando';
      return;
    }
    this.cinta = this.cinta.filter(p => --p.edad > 0);
    const anterior = { x: volador.x, y: volador.y };
    volador.vy += .32;
    volador.x += volador.vx;
    volador.y += volador.vy;
    if (volador.x < 8 || volador.x > 792) {
      volador.x = 2 * clamp(volador.x, 8, 792) - volador.x;
      volador.vx *= -1;
    }

    for (const [index, fila] of this.filas.entries()) {
      const delta = fila.direccion * Math.min(2.4, .65 + .15 * (this.nivel - 1));
      let pop = false;
      for (const globo of fila.globos) {
        const x = globo.x;
        globo.x = modulo(x + delta);
        if (!globo.vivo) continue;
        for (const vuelta of [-800, 0, 800]) {
          if (!cercaDelSegmento(anterior.x - x - vuelta, anterior.y - fila.y,
            volador.x - x - vuelta - delta, volador.y - fila.y, 20)) continue;
          globo.vivo = false;
          this.puntaje += fila.puntos;
          pop = true;
          break;
        }
      }
      if (!pop) continue;
      this.sonar('pop');
      if (fila.globos.every(g => !g.vivo)) {
        this.mascara |= 1 << index;
        if (index === 0) this.vidas = Math.min(9, this.vidas + 1);
        if (this.mascara === 7) {
          this.nivel++;
          this.mascara = 0;
        }
        this.filaPendiente = index;
        this.fase = 'transicion';
        this.reloj = 24;
        this.sonar('premio');
        return;
      }
    }

    const antes = anterior.y + lado - this.superficie(anterior.x);
    const despues = volador.y + lado - this.superficie(volador.x);
    if (volador.vy > 0 && antes <= 0 && despues >= 0 && this.inclinacion === this.receptor) {
      const t = -antes / (despues - antes || 1);
      const x = anterior.x + (volador.x - anterior.x) * t;
      const d = this.receptor * (x - this.pivoteX);
      if (d >= 0 && d <= largo + 4) {
        const salto = impulso(d / largo, volador.vy);
        espera.vx = this.receptor * salto.vy * Math.tan(salto.angulo * Math.PI / 180);
        espera.vy = -salto.vy;
        espera.enVuelo = true;
        Object.assign(volador, { x, y: this.superficie(x) - lado, vx: 0, vy: 0, enVuelo: false });
        this.apoyo = (x - this.pivoteX) / largo;
        this.receptor *= -1;
        this.frio = Math.max(this.frio, 8);
        this.cinta.push({ x, y: volador.y, edad: 22 });
        this.sonar('salto');
        return;
      }
    }
    if (volador.y + lado >= piso) {
      volador.y = piso - lado;
      this.vidas--;
      this.fase = this.vidas ? 'transicion' : 'fin';
      this.reloj = 30;
      this.sonar('fallo');
    }
  }

  render(c: CanvasRenderingContext2D, prefs: Preferencias) {
    c.fillStyle = '#261d37';
    c.fillRect(0, 0, 800, 600);
    for (let i = -2; i < 12; i++) {
      const x = i * 93;
      forma(c, [[400, 61], [x, 591], [x + 43, 591]], '#302341');
    }
    forma(c, [[0, 62], [135, 62], [0, 355]], '#543049');
    forma(c, [[665, 62], [800, 62], [800, 355]], '#543049');
    c.fillStyle = '#48314e';
    c.fillRect(0, 568, 800, 32);
    for (let x = 0; x < 800; x += 32) c.fillRect(x, 561, 17, 5);
    trazo(c, 0, piso, 800, piso, 4, '#ff8d83');
    for (const fila of this.filas) {
      trazo(c, 0, fila.y + 20, 800, fila.y + 20, 1, '#72536a');
      for (const g of fila.globos) {
        if (!g.vivo) continue;
        for (const x of [g.x - 800, g.x, g.x + 800]) {
          if (x < -14 || x > 814) continue;
          forma(c, [[x - 7, fila.y - 12], [x + 7, fila.y - 12], [x + 12, fila.y - 5], [x + 12, fila.y + 4],
            [x + 5, fila.y + 11], [x + 2, fila.y + 12], [x + 4, fila.y + 16], [x - 4, fila.y + 16],
            [x - 2, fila.y + 12], [x - 12, fila.y + 4], [x - 12, fila.y - 5]], fila.color);
          texto(c, fila.simbolo, x, fila.y - 1, 14, '#282132', 'center');
        }
      }
    }
    forma(c, [[this.pivoteX, yPivote], [this.pivoteX - 21, 568], [this.pivoteX + 21, 568]], '#ae795e');
    const a = this.pivoteX - largo, b = this.pivoteX + largo;
    trazo(c, a, this.superficie(a), b, this.superficie(b), 7, '#e9af80');
    const extremo = this.pivoteX + this.receptor * largo;
    disco(c, extremo, this.superficie(extremo), 6, '#ffd166');
    for (const [i, ac] of this.acrobatas.entries()) {
      if (ac.y < 62) forma(c, [[ac.x, 66], [ac.x - 7, 77], [ac.x + 7, 77]], '#ffd166');
      else this.sprite(c, ac, i);
    }
    if (prefs.detalles && !prefs.reducirMovimiento) {
      for (const p of this.cinta) {
        for (let n = 0; n < 4; n++) {
          c.fillStyle = n % 2 ? '#ef8ba6' : '#ffd166';
          const d = 24 - p.edad;
          c.fillRect(p.x - 18 + n * 12, p.y - d - n * 3, 6, 3);
        }
      }
    }
    banda(c, 'Circus Reimagined', `PUNTOS ${this.puntaje}   VIDAS ${this.vidas}   NIVEL ${this.nivel}`, '#ffaf9a');
    if (this.fase === 'intro') cartel(c, 'La carpa de papel', 'Recibe al acróbata por el extremo libre.', 418);
    if (this.fase === 'transicion') {
      const mensaje = this.filaPendiente === null ? 'Nueva salida…' : this.filaPendiente === 0 ? '¡Fila roja! · Vida extra' : '¡Fila completa!';
      texto(c, mensaje, 400, 352, 24, '#ffd166', 'center');
    }
  }

  private sprite(c: CanvasRenderingContext2D, a: Acrobata, i: number) {
    const x = Math.round(a.x) - 8, y = Math.round(a.y) - 8;
    const color = i ? '#70edc4' : '#ffc568';
    forma(c, [[x + 8, y], [x + 14, y + 5], [x + 8, y + 10], [x + 2, y + 5]], color);
    c.fillStyle = '#fff0cd';
    c.fillRect(x + 5, y + 4, 7, 4);
    c.fillStyle = '#302341';
    c.fillRect(x + 7, y + 5, 1, 2);
    c.fillRect(x + 10, y + 5, 1, 2);
    c.fillStyle = color;
    c.fillRect(x + 4, y + 9, 8, 5);
    c.fillRect(x + (a.enVuelo ? 0 : 2), y + 9, 4, 2);
    c.fillRect(x + 12, y + (a.enVuelo ? 7 : 10), 4, 2);
    c.fillRect(x + 3, y + 14, 4, 2);
    c.fillRect(x + 9, y + 14, 4, 2);
  }
}
