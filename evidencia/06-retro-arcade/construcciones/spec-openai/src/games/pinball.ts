import { banda, disco, forma, texto, trazo } from '../core/dibujo.ts';
import { clamp, type Emitir, type Entrada, type Juego, type Preferencias, type Punto } from '../core/types.ts';
import {
  activo, bumpers, caras, carriles, contactoCircular, contactoSegmento, drenajePos, flipper, limitar,
  paredes, radioFlipper, rampa, raices, reposo, resolver, semiancho, servicio, slings, zonaLibre, type Bola, type Segmento,
} from './mesa.ts';

const h = .25;
const velocidadSubida = .16;
const velocidadRetorno = .10;
const guias = [...paredes, ...rampa];
const angulosReposo = () => [reposo, Math.PI - reposo];
const bolaInicial = (): Bola => ({ ...servicio, vx: 0, vy: 0, r: 8 });
type Fase = 'lanzamiento' | 'jugando' | 'fin';

export class Pinball implements Juego {
  pausado = false;
  puntaje = 0;
  private fase: Fase = 'lanzamiento';
  private bolas = 3;
  private multiplicador: 1 | 2 = 1;
  private abc: [boolean, boolean, boolean] = [false, false, false];
  private tick = 0;
  private hastaTilt = 0;
  private siguienteTilt = 0;
  private bola = bolaInicial();
  private angulos = angulosReposo();
  private cargaTicks = 0;
  private bumpContacto = [false, false, false];
  private bumpTiempo = [0, 0, 0];
  private constelacion = [false, false, false];
  private slingTiempo = [0, 0];
  private enCarril = false;

  constructor(private readonly sonar: Emitir) {}

  get terminado() { return this.fase === 'fin'; }

  private get tilt() { return this.tick < this.hastaTilt; }

  zonaLibre() { return { ...zonaLibre }; }
  carrilesPos() { return carriles.map(p => ({ ...p })); }
  drenajePos() { return { ...drenajePos }; }
  destroy() {}

  limpiarEntrada() { this.cargaTicks = 0; }

  estado() {
    return {
      fase: this.pausado ? 'pausa' as const : this.tilt && !this.terminado ? 'tilt' as const : this.fase,
      puntaje: this.puntaje, bolas: this.bolas, multiplicador: this.multiplicador,
      carriles: [...this.abc], tilt: this.tilt && !this.terminado, bola: { ...this.bola },
      flippers: { izq: this.angulos[0], der: this.angulos[1] }, carga: this.cargaTicks / 60,
      bumpers: bumpers.map(p => ({ ...p })), tick: this.tick,
    };
  }

  colocarBola(x: number, y: number, vx: number, vy: number) {
    if (this.terminado || ![x, y, vx, vy].every(Number.isFinite)) return;
    this.bola = { x, y, vx, vy, r: 8 };
    this.fase = 'jugando';
    this.cargaTicks = 0;
    this.enCarril = false;
    this.bumpContacto = [false, false, false];
    this.bumpTiempo = [0, 0, 0];
  }

  private drenar() {
    this.bolas--;
    this.multiplicador = 1;
    this.abc = [false, false, false];
    this.bumpContacto = [false, false, false];
    this.bumpTiempo = [0, 0, 0];
    this.slingTiempo = [0, 0];
    this.angulos = angulosReposo();
    this.cargaTicks = 0;
    this.enCarril = false;
    this.sonar('fallo');
    if (this.bolas > 0) {
      this.bola = bolaInicial();
      this.fase = 'lanzamiento';
    } else {
      this.fase = 'fin';
    }
  }

  private cruzarCarriles(ax: number, ay: number, bx: number, by: number) {
    if (this.tilt || by >= ay) return;
    carriles.forEach((p, i) => {
      if (ay >= p.y && by < p.y) {
        const x = ax + (bx - ax) * (ay - p.y) / (ay - by);
        if (Math.abs(x - p.x) <= semiancho) this.abc[i] = true;
      }
    });
    if (this.abc.every(Boolean)) {
      this.multiplicador = 2;
      this.abc = [false, false, false];
      this.sonar('premio');
    }
  }

  update(e: Entrada) {
    if (this.pausado || this.terminado) return;
    this.tick++;
    if (e.pressed.has('tilt') && this.tick >= this.siguienteTilt) {
      this.hastaTilt = this.tick + 120;
      this.siguienteTilt = this.tick + 300;
      this.sonar('tilt');
    }
    const botones = (['izq', 'der'] as const).map(a => !this.tilt && e.held.has(a));
    if (!this.tilt && (e.pressed.has('izq') || e.pressed.has('der'))) this.sonar('flipper');

    if (this.fase === 'lanzamiento') {
      if (e.held.has('cargar')) this.cargaTicks = Math.min(60, this.cargaTicks + 1);
      if (e.released.has('cargar') && this.cargaTicks > 0) {
        this.bola.vy = -(10 + 12 * this.cargaTicks / 60);
        this.cargaTicks = 0;
        this.fase = 'jugando';
        this.enCarril = true;
        this.sonar('lanzar');
      } else if (!e.held.has('cargar')) {
        this.cargaTicks = 0;
      }
    }

    const b = this.bola;
    for (let s = 0; s < 4; s++) {
      const omegas = botones.map((sube, i) => {
        const a = sube ? activo : reposo;
        const objetivo = i ? Math.PI - a : a;
        const limite = (sube ? velocidadSubida : velocidadRetorno) * h;
        const delta = clamp(objetivo - this.angulos[i], -limite, limite);
        this.angulos[i] += delta;
        return delta / h;
      });
      if (this.fase !== 'jugando') continue;
      const ax = b.x, ay = b.y;
      b.vy += .25 * h;
      limitar(b);
      b.x += b.vx * h;
      b.y += b.vy * h;
      this.cruzarCarriles(ax, ay, b.x, b.y);
      if (b.y >= 572) {
        this.drenar();
        return;
      }
      if (this.enCarril && b.x <= 620) this.enCarril = false;
      if (this.enCarril && b.y >= servicio.y && b.vy > 0) {
        this.bola = bolaInicial();
        this.fase = 'lanzamiento';
        this.enCarril = false;
        return;
      }
      const flippers = this.angulos.map((a, i) => flipper(i, a));
      for (let iter = 0; iter < 3; iter++) {
        let contacto = false;
        for (const p of guias) {
          const c = contactoSegmento(b, p);
          if (!c) continue;
          resolver(b, c, .82);
          contacto = true;
        }
        for (const [i, f] of flippers.entries()) {
          const c = contactoSegmento(b, f, radioFlipper);
          if (!c) continue;
          const dx = c.x - f.a.x, dy = c.y - f.a.y;
          let w = this.tilt ? 0 : omegas[i];
          // La cara accionada cede bajo el impacto y el actuador la empuja aun al final del recorrido.
          const empuje = (i ? 1 : -1) * velocidadSubida / 2;
          if (botones[i] && Math.abs(w) < Math.abs(empuje)
            && empuje * (dx * c.ny - dy * c.nx) > 0 && b.vx * c.nx + b.vy * c.ny < 0) w = empuje;
          resolver(b, c, .82, -w * dy, w * dx);
          contacto = true;
        }
        bumpers.forEach((p, i) => {
          const c = contactoCircular(b, p.x, p.y, p.r);
          if (!c) return;
          resolver(b, c, .9);
          if (!this.bumpContacto[i] && this.tick >= this.bumpTiempo[i]) {
            b.vx += 3 * c.nx;
            b.vy += 3 * c.ny;
            this.bumpTiempo[i] = this.tick + 9;
            if (!this.tilt) {
              this.puntaje += 100 * this.multiplicador;
              this.constelacion[i] = true;
              this.sonar('bumper');
            }
          }
          this.bumpContacto[i] = true;
          contacto = true;
        });
        caras.forEach((triangulo, i) => {
          for (const p of triangulo) {
            const c = contactoSegmento(b, p, 2);
            if (!c) continue;
            resolver(b, c, .90);
            if (this.tick >= this.slingTiempo[i]) {
              b.vx += 3 * c.nx;
              b.vy += 3 * c.ny;
              this.slingTiempo[i] = this.tick + 9;
              this.sonar('flipper');
            }
            contacto = true;
          }
        });
        limitar(b);
        if (!contacto) break;
      }
      bumpers.forEach((p, i) => {
        if (Math.hypot(b.x - p.x, b.y - p.y) > b.r + p.r + 1) this.bumpContacto[i] = false;
      });
    }
  }

  render(c: CanvasRenderingContext2D, prefs: Preferencias) {
    c.fillStyle = '#0c192a';
    c.fillRect(0, 0, 800, 600);
    for (let i = 0; i < 76; i++) {
      c.fillStyle = i % 7 === 0 ? '#e9af80' : '#456176';
      c.fillRect((i * 131 + 37) % 800, 68 + (i * 97) % 520, i % 7 === 0 ? 3 : 2, 2);
    }
    c.strokeStyle = '#234153';
    c.lineWidth = 2;
    for (const r of [65, 105, 154, 220]) {
      c.beginPath();
      c.ellipse(391, 311, r * 1.13, r, -.4, 0, Math.PI * 2);
      c.stroke();
    }
    texto(c, 'OBS / 06', 117, 102, 15, '#8bafbe');
    texto(c, 'DRENAJE', 400, 577, 15, '#a9bcce', 'center');
    texto(c, 'ÓRBITA', 578, 324, 13, '#8bafbe', 'center');
    for (const p of paredes) this.linea(c, p, 5, '#c48a73');
    for (const p of rampa) this.linea(c, p, 3, '#70c3c0');
    carriles.forEach((p, i) => {
      c.fillStyle = this.abc[i] ? '#ffe190' : '#223751';
      c.fillRect(p.x - semiancho, p.y - 11, 2 * semiancho, 22);
      texto(c, 'ABC'[i], p.x, p.y, 17, this.abc[i] ? '#332539' : '#baf4eb', 'center');
    });
    if (prefs.detalles) {
      let previo: Punto | undefined;
      bumpers.forEach((p, i) => {
        if (!this.constelacion[i]) return;
        if (previo) trazo(c, previo.x, previo.y, p.x, p.y, 2, '#e9bd86');
        previo = p;
      });
    }
    bumpers.forEach((p, i) => {
      disco(c, p.x, p.y, p.r, this.tick < this.bumpTiempo[i] ? '#ffe8ad' : '#ce9176');
      disco(c, p.x, p.y, p.r - 5, '#385270');
      disco(c, p.x, p.y, 10, this.constelacion[i] && prefs.detalles ? '#ffe8ad' : '#62bfc0');
      texto(c, String(i + 1), p.x, p.y, 13, '#152637', 'center');
    });
    slings.forEach((p, i) => forma(c, p.map(({ x, y }) => [x, y] as const),
      this.tick < this.slingTiempo[i] ? '#ffce80' : '#ad716a'));
    this.angulos.forEach((a, i) => {
      c.lineCap = 'round';
      this.linea(c, flipper(i, a), 2 * radioFlipper, '#69d6cc');
      c.lineCap = 'butt';
      disco(c, raices[i].x, raices[i].y, 8, '#edc392');
    });
    if (!this.terminado) {
      disco(c, this.bola.x, this.bola.y, this.bola.r, '#fff3d1');
      disco(c, this.bola.x - 2, this.bola.y - 3, 2, '#fff');
    }
    if (this.fase === 'lanzamiento') {
      c.fillStyle = '#294c5b';
      c.fillRect(711, 353, 15, 180);
      c.fillStyle = '#ffd166';
      const alto = 180 * this.cargaTicks / 60;
      c.fillRect(711, 533 - alto, 15, alto);
      texto(c, 'CARGA', 718, 552, 15, '#ffd166', 'center');
      texto(c, 'Mantén y suelta el émbolo', 400, 534, 18, '#f6d1a8', 'center');
    }
    if (this.tilt && !this.terminado) texto(c, 'TILT · SIN PUNTOS', 400, 93, 22, '#ff9d8c', 'center');
    banda(c, 'Retro Space Pinball', `PUNTOS ${this.puntaje}   BOLAS ${this.bolas}   ×${this.multiplicador}`, '#8ce5d9');
  }

  private linea(c: CanvasRenderingContext2D, s: Segmento, ancho: number, color: string) {
    trazo(c, s.a.x, s.a.y, s.b.x, s.b.y, ancho, color);
  }
}
