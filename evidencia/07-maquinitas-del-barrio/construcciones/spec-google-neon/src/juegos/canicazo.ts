import type { CanicaEstado, EstadoCanicazo, TapitaEstado } from '../nucleo/tipos';
import type { PRNG } from '../nucleo/prng';
import type { GestorEntrada } from '../motor/entrada';
import type { LienzoIndexado } from '../motor/lienzo';
import type { MotorAudio } from '../motor/audio';
import type { CartuchoRuntime } from './base';
import { COL } from '../nucleo/paleta';
import { dibujarTexto, dibujarTextoCentrado } from '../motor/fuente';

const DT_SUB = 1 / 240; // 4 subpasos por tick a 60 Hz
const SUBPASOS = 4;
const ROCE = 120;
const RESTITUCION_PARED = 0.7;

const CAMPO_MIN_X = 8;
const CAMPO_MAX_X = 312;
const CAMPO_MIN_Y = 24;
const CAMPO_MAX_Y = 232;

const CIRCULO_X = 160;
const CIRCULO_Y = 120;
const CIRCULO_R = 80;

const RAYA_Y = 222;
const RADIO_TIRITA = 5;
const MASA_TIRITA = 1.5;
const RADIO_CANICA = 4;
const MASA_CANICA = 1.0;
const RADIO_TAPITA = 6;

interface CuerpoMovil {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  masa: number;
}

interface CanicaInterna extends CuerpoMovil {
  id: number;
  dorada: boolean;
  fuera: boolean;
  color: number;
}

const COLORES_CANICA = [COL.ROJO, COL.AZUL, COL.VERDE, COL.VIOLETA, COL.CORAL, COL.MENTA];

export class CanicazoJuego implements CartuchoRuntime<EstadoCanicazo> {
  readonly es2J: boolean;
  private readonly prng: PRNG;

  private fase: EstadoCanicazo['fase'] = 'preparados';
  private fasePreviaPausa: EstadoCanicazo['fase'] = 'apuntando';
  private ticksPreparados = 84;
  private ticksRonda = 0;

  private ronda = 1;
  private turno: 1 | 2 = 1;
  private ultimoTirador: 1 | 2 = 1;
  private tiros: [number, number] = [7, 0];
  private puntaje: [number, number] = [0, 0];

  private fuerza = 0;
  private dirCarga = 1;
  private angulo = -90;

  private tirita: CuerpoMovil = {
    x: 160,
    y: RAYA_Y,
    vx: 0,
    vy: 0,
    r: RADIO_TIRITA,
    masa: MASA_TIRITA,
  };

  private canicas: CanicaInterna[] = [];
  private tapitas: TapitaEstado[] = [];
  private avisoTexto = '';
  private avisoTicks = 0;
  private shakeTicks = 0;

  constructor(prng: PRNG, es2J: boolean) {
    this.prng = prng;
    this.es2J = es2J;
    this.iniciarRonda(1, 1, true);
  }

  private iniciarRonda(n: number, jugadorInicial: 1 | 2, mantenerPreparados = false): void {
    this.ronda = Math.max(1, n);
    const numCanicas = Math.min(14, 6 + 2 * (this.ronda - 1));
    const numTiros = Math.ceil(0.75 * numCanicas) + 2;
    this.tiros = this.es2J ? [numTiros, numTiros] : [numTiros, 0];
    this.turno = this.es2J ? jugadorInicial : 1;

    this.canicas = [];
    const indiceDorada = this.ronda >= 3 ? this.prng.entero(0, numCanicas - 1) : -1;

    for (let i = 0; i < numCanicas; i++) {
      let cx = CIRCULO_X;
      let cy = CIRCULO_Y;
      for (let intento = 0; intento < 200; intento++) {
        const ang = this.prng.rango(0, Math.PI * 2);
        const rad = Math.sqrt(this.prng.next()) * (CIRCULO_R - 12);
        cx = CIRCULO_X + Math.cos(ang) * rad;
        cy = CIRCULO_Y + Math.sin(ang) * rad;
        let ok = true;
        for (const otra of this.canicas) {
          if (Math.hypot(cx - otra.x, cy - otra.y) < 10.5) {
            ok = false;
            break;
          }
        }
        if (ok) break;
      }
      const dorada = i === indiceDorada;
      this.canicas.push({
        id: i + 1,
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        r: RADIO_CANICA,
        masa: MASA_CANICA,
        dorada,
        fuera: false,
        color: dorada ? COL.AMARILLO : COLORES_CANICA[i % COLORES_CANICA.length],
      });
    }

    this.tapitas = [];
    if (this.ronda >= 4) {
      const numTapitas = Math.min(3, 1 + Math.floor((this.ronda - 4) / 2));
      for (let i = 0; i < numTapitas; i++) {
        let tx = CIRCULO_X;
        let ty = CIRCULO_Y;
        for (let intento = 0; intento < 200; intento++) {
          const ang = this.prng.rango(0, Math.PI * 2);
          const rad = this.prng.rango(24, CIRCULO_R - 14);
          tx = CIRCULO_X + Math.cos(ang) * rad;
          ty = CIRCULO_Y + Math.sin(ang) * rad;
          let ok = true;
          for (const c of this.canicas) {
            if (Math.hypot(tx - c.x, ty - c.y) < RADIO_TAPITA + RADIO_CANICA + 5) {
              ok = false;
              break;
            }
          }
          for (const t of this.tapitas) {
            if (Math.hypot(tx - t.x, ty - t.y) < RADIO_TAPITA * 2 + 8) {
              ok = false;
              break;
            }
          }
          if (ok) break;
        }
        this.tapitas.push({ x: tx, y: ty, r: RADIO_TAPITA });
      }
    }

    this.colocarTiritaEnRaya();
    if (!mantenerPreparados) {
      this.fase = 'apuntando';
    }
  }

  private colocarTiritaEnRaya(): void {
    this.tirita.x = 160;
    this.tirita.y = RAYA_Y;
    this.tirita.vx = 0;
    this.tirita.vy = 0;
    this.fuerza = 0;
    this.dirCarga = 1;
  }

  private lanzarTirita(audio?: MotorAudio): void {
    const rad = (this.angulo * Math.PI) / 180;
    const vel = 60 + 300 * this.fuerza;
    this.tirita.vx = Math.cos(rad) * vel;
    this.tirita.vy = Math.sin(rad) * vel;
    const idx = this.turno - 1;
    this.tiros[idx] = Math.max(0, this.tiros[idx] - 1);
    this.ultimoTirador = this.turno;
    this.fase = 'rodando';
    audio?.sfx('salto');
  }

  saltarPreparados(): void {
    if (this.fase === 'preparados') {
      this.ticksPreparados = 0;
      this.fase = 'apuntando';
    }
  }

  pausar(): void {
    if (this.fase !== 'pausa' && this.fase !== 'fin') {
      this.fasePreviaPausa = this.fase;
      this.fase = 'pausa';
    }
  }

  reanudar(): void {
    if (this.fase === 'pausa') {
      this.fase = this.fasePreviaPausa;
    }
  }

  estaEnPausa(): boolean {
    return this.fase === 'pausa';
  }

  estaEnFin(): boolean {
    return this.fase === 'fin';
  }

  turnoActual(): 1 | 2 {
    return this.turno;
  }

  puntajes(): [number, number] {
    return [this.puntaje[0], this.puntaje[1]];
  }

  private resolverChoqueMoviles(a: CuerpoMovil, b: CuerpoMovil, audio: MotorAudio): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = a.r + b.r;
    const dist2 = dx * dx + dy * dy;
    if (dist2 >= minDist * minDist) return;

    const dist = Math.sqrt(dist2);
    const nx = dist > 1e-6 ? dx / dist : 1;
    const ny = dist > 1e-6 ? dy / dist : 0;
    const solape = minDist - dist;

    const invMa = 1 / a.masa;
    const invMb = 1 / b.masa;
    const sumaInv = invMa + invMb;

    a.x -= nx * solape * (invMa / sumaInv);
    a.y -= ny * solape * (invMa / sumaInv);
    b.x += nx * solape * (invMb / sumaInv);
    b.y += ny * solape * (invMb / sumaInv);

    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const velNormal = rvx * nx + rvy * ny;
    if (velNormal >= 0) return;

    const impulso = -(2 * velNormal) / sumaInv; // e = 1.0 elastico
    a.vx -= impulso * invMa * nx;
    a.vy -= impulso * invMa * ny;
    b.vx += impulso * invMb * nx;
    b.vy += impulso * invMb * ny;

    const mag = Math.min(1, Math.abs(velNormal) / 240);
    if (mag > 0.08) {
      audio.sfx('choque', mag);
    }
  }

  private resolverChoqueTapita(c: CuerpoMovil, t: TapitaEstado, audio: MotorAudio): void {
    const dx = c.x - t.x;
    const dy = c.y - t.y;
    const minDist = c.r + t.r;
    const dist2 = dx * dx + dy * dy;
    if (dist2 >= minDist * minDist) return;

    const dist = Math.sqrt(dist2);
    const nx = dist > 1e-6 ? dx / dist : 1;
    const ny = dist > 1e-6 ? dy / dist : 0;
    const solape = minDist - dist;
    c.x += nx * solape;
    c.y += ny * solape;

    const vn = c.vx * nx + c.vy * ny;
    if (vn < 0) {
      c.vx -= 2 * vn * nx;
      c.vy -= 2 * vn * ny;
      audio.sfx('borde');
    }
  }

  private liquidarTiro(audio: MotorAudio): void {
    this.tirita.vx = 0;
    this.tirita.vy = 0;
    for (const c of this.canicas) {
      c.vx = 0;
      c.vy = 0;
      c.fuera = Math.hypot(c.x - CIRCULO_X, c.y - CIRCULO_Y) > CIRCULO_R;
    }

    const idx = this.turno - 1;
    const sacadas = this.canicas.filter((c) => c.fuera).sort((a, b) => a.id - b.id);
    if (sacadas.length > 0) {
      let ganado = 0;
      for (let k = 0; k < sacadas.length; k++) {
        const base = sacadas[k].dorada ? 300 : 100;
        ganado += base * (k + 1);
      }
      this.puntaje[idx] += ganado;
      this.canicas = this.canicas.filter((c) => !c.fuera);
      this.avisoTexto = `+${ganado} PTS`;
      this.avisoTicks = 45;
      audio.sfx('combo');
    }

    // Penalizacion TE QUEDASTE si la tirita termina dentro del circulo
    const tiritaDentro = Math.hypot(this.tirita.x - CIRCULO_X, this.tirita.y - CIRCULO_Y) <= CIRCULO_R;
    if (tiritaDentro) {
      this.puntaje[idx] = Math.max(0, this.puntaje[idx] - 50);
      this.avisoTexto = 'TE QUEDASTE -50';
      this.avisoTicks = 60;
      this.shakeTicks = 6;
      audio.sfx('penalizacion');
    }

    // Circulo limpio -> bono por tiros sobrantes y siguiente ronda
    if (this.canicas.length === 0) {
      if (this.es2J) {
        this.puntaje[0] += 50 * this.tiros[0];
        this.puntaje[1] += 50 * this.tiros[1];
      } else {
        this.puntaje[0] += 50 * this.tiros[0];
      }
      this.fase = 'ronda';
      this.ticksRonda = 45;
      audio.sfx('victoria');
      return;
    }

    // Comprobar si quedan tiros
    if (this.es2J) {
      if (this.tiros[0] <= 0 && this.tiros[1] <= 0) {
        this.fase = 'fin';
        audio.sfx('derrota');
        return;
      }
      const otro: 1 | 2 = this.turno === 1 ? 2 : 1;
      if (this.tiros[otro - 1] > 0) {
        this.turno = otro;
      }
    } else if (this.tiros[0] <= 0) {
      this.fase = 'fin';
      audio.sfx('derrota');
      return;
    }

    this.colocarTiritaEnRaya();
    this.fase = 'apuntando';
  }

  paso(entrada: GestorEntrada, audio: MotorAudio, _reducirMovimiento: boolean): void {
    if (this.fase === 'pausa' || this.fase === 'fin') return;
    if (this.avisoTicks > 0) this.avisoTicks -= 1;
    if (this.shakeTicks > 0) this.shakeTicks -= 1;

    if (this.fase === 'preparados') {
      this.ticksPreparados -= 1;
      if (this.ticksPreparados <= 0) {
        this.fase = 'apuntando';
      }
      return;
    }

    if (this.fase === 'ronda') {
      this.ticksRonda -= 1;
      if (this.ticksRonda <= 0) {
        const siguiente: 1 | 2 = this.es2J ? (this.ultimoTirador === 1 ? 2 : 1) : 1;
        this.iniciarRonda(this.ronda + 1, siguiente, false);
      }
      return;
    }

    const inp = entrada.jugador(this.turno);

    if (this.fase === 'apuntando') {
      const dt = 1 / 60;
      if (inp.izquierda) this.tirita.x = Math.max(20, this.tirita.x - 80 * dt);
      if (inp.derecha) this.tirita.x = Math.min(300, this.tirita.x + 80 * dt);
      if (inp.arriba) this.angulo = Math.max(-160, this.angulo - 90 * dt);
      if (inp.abajo) this.angulo = Math.min(-20, this.angulo + 90 * dt);

      if (inp.recienPulsado.A || inp.A) {
        this.fuerza = 0;
        this.dirCarga = 1;
        this.fase = 'cargando';
      }
      return;
    }

    if (this.fase === 'cargando') {
      const dt = 1 / 60;
      if (inp.A) {
        this.fuerza += this.dirCarga * dt;
        if (this.fuerza >= 1) {
          this.fuerza = 1;
          this.dirCarga = -1;
        } else if (this.fuerza <= 0) {
          this.fuerza = 0;
          this.dirCarga = 1;
        }
      } else {
        this.lanzarTirita(audio);
      }
      return;
    }

    // Fase 'rodando': 4 subpasos fisicos por tick
    const cuerpos: CuerpoMovil[] = [this.tirita, ...this.canicas];
    for (let s = 0; s < SUBPASOS; s++) {
      for (let i = 0; i < cuerpos.length; i++) {
        const c = cuerpos[i];
        c.x += c.vx * DT_SUB;
        c.y += c.vy * DT_SUB;

        // Roce lineal 120 px/s^2
        const speed = Math.hypot(c.vx, c.vy);
        if (speed > 0) {
          const ns = Math.max(0, speed - ROCE * DT_SUB);
          const factor = ns / speed;
          c.vx *= factor;
          c.vy *= factor;
        }

        // Bordes del campo con restitucion 0.7
        if (c.x < CAMPO_MIN_X + c.r) {
          c.x = CAMPO_MIN_X + c.r;
          c.vx = Math.abs(c.vx) * RESTITUCION_PARED;
          audio.sfx('borde');
        } else if (c.x > CAMPO_MAX_X - c.r) {
          c.x = CAMPO_MAX_X - c.r;
          c.vx = -Math.abs(c.vx) * RESTITUCION_PARED;
          audio.sfx('borde');
        }
        if (c.y < CAMPO_MIN_Y + c.r) {
          c.y = CAMPO_MIN_Y + c.r;
          c.vy = Math.abs(c.vy) * RESTITUCION_PARED;
          audio.sfx('borde');
        } else if (c.y > CAMPO_MAX_Y - c.r) {
          c.y = CAMPO_MAX_Y - c.r;
          c.vy = -Math.abs(c.vy) * RESTITUCION_PARED;
          audio.sfx('borde');
        }
      }

      // Choques entre cuerpos moviles
      for (let i = 0; i < cuerpos.length; i++) {
        for (let j = i + 1; j < cuerpos.length; j++) {
          this.resolverChoqueMoviles(cuerpos[i], cuerpos[j], audio);
        }
      }

      // Choques contra tapitas fijas
      for (let i = 0; i < cuerpos.length; i++) {
        for (let j = 0; j < this.tapitas.length; j++) {
          this.resolverChoqueTapita(cuerpos[i], this.tapitas[j], audio);
        }
      }
    }

    let todasLentas = Math.hypot(this.tirita.vx, this.tirita.vy) < 2;
    for (const c of this.canicas) {
      c.fuera = Math.hypot(c.x - CIRCULO_X, c.y - CIRCULO_Y) > CIRCULO_R;
      if (Math.hypot(c.vx, c.vy) >= 2) {
        todasLentas = false;
      }
    }

    if (todasLentas) {
      this.liquidarTiro(audio);
    }
  }

  estado(): EstadoCanicazo {
    return {
      fase: this.fase,
      ronda: this.ronda,
      turno: this.turno,
      tiros: [this.tiros[0], this.tiros[1]],
      puntaje: [this.puntaje[0], this.puntaje[1]],
      fuerza: Math.round(this.fuerza * 1000) / 1000,
      angulo: Math.round(this.angulo * 100) / 100,
      tirita: {
        x: Math.round(this.tirita.x * 100) / 100,
        y: Math.round(this.tirita.y * 100) / 100,
        vx: Math.round(this.tirita.vx * 100) / 100,
        vy: Math.round(this.tirita.vy * 100) / 100,
        r: this.tirita.r,
      },
      canicas: this.canicas.map(
        (c): CanicaEstado => ({
          id: c.id,
          x: Math.round(c.x * 100) / 100,
          y: Math.round(c.y * 100) / 100,
          vx: Math.round(c.vx * 100) / 100,
          vy: Math.round(c.vy * 100) / 100,
          r: c.r,
          dorada: c.dorada,
          fuera: c.fuera,
        })
      ),
      tapitas: this.tapitas.map((t) => ({ x: t.x, y: t.y, r: t.r })),
      circulo: { x: CIRCULO_X, y: CIRCULO_Y, r: CIRCULO_R },
    };
  }

  fixture(nombre: string, ...args: unknown[]): void {
    this.saltarPreparados();
    switch (nombre) {
      case 'tirar': {
        const x = Number(args[0] ?? 160);
        const angulo = Number(args[1] ?? -90);
        const fuerza = Math.max(0, Math.min(1, Number(args[2] ?? 0.5)));
        this.tirita.x = Math.max(20, Math.min(300, x));
        this.tirita.y = RAYA_Y;
        this.angulo = Math.max(-160, Math.min(-20, angulo));
        this.fuerza = fuerza;
        this.lanzarTirita();
        break;
      }
      case 'canicas': {
        const lista = Array.isArray(args[0]) ? (args[0] as unknown[]) : [];
        this.canicas = lista.map((item, idx) => {
          const par = Array.isArray(item) ? item : [160, 120];
          const x = Number(par[0] ?? 160);
          const y = Number(par[1] ?? 120);
          return {
            id: idx + 1,
            x,
            y,
            vx: 0,
            vy: 0,
            r: RADIO_CANICA,
            masa: MASA_CANICA,
            dorada: false,
            fuera: Math.hypot(x - CIRCULO_X, y - CIRCULO_Y) > CIRCULO_R,
            color: COLORES_CANICA[idx % COLORES_CANICA.length],
          };
        });
        break;
      }
      case 'ronda': {
        const n = Math.max(1, Math.floor(Number(args[0] ?? 1)));
        this.iniciarRonda(n, 1, false);
        break;
      }
    }
  }

  dibujar(lienzo: LienzoIndexado, reducirMovimiento: boolean): void {
    const ox = !reducirMovimiento && this.shakeTicks > 0 ? (this.shakeTicks % 2 === 0 ? 2 : -2) : 0;
    lienzo.fijarDesplazamiento(ox, 0);

    // Vereda de cemento con juntas de baldosas
    lienzo.limpiar(COL.CEMENTO);
    lienzo.rect(0, 0, 320, 22, COL.NOCHE);
    lienzo.rect(0, 22, 320, 2, COL.PIZARRA);

    for (let x = 40; x < 320; x += 40) {
      lienzo.rect(x, 24, 1, 216, COL.PIZARRA);
    }
    for (let y = 64; y < 240; y += 40) {
      lienzo.rect(0, y, 320, 1, COL.PIZARRA);
    }

    // Borde del campo de juego
    lienzo.rectBorde(
      CAMPO_MIN_X,
      CAMPO_MIN_Y,
      CAMPO_MAX_X - CAMPO_MIN_X,
      CAMPO_MAX_Y - CAMPO_MIN_Y,
      COL.GRIS
    );

    // Circulo de tiza
    lienzo.circuloBorde(CIRCULO_X, CIRCULO_Y, CIRCULO_R, COL.TIZA);
    lienzo.circuloBorde(CIRCULO_X, CIRCULO_Y, CIRCULO_R - 1, COL.GRIS);

    // Raya de tiro
    lienzo.lineaPunteada(20, RAYA_Y, 300, RAYA_Y, 6, 4, COL.TIZA);

    // Tapitas fijas
    for (const t of this.tapitas) {
      lienzo.circuloRelleno(t.x, t.y, t.r, COL.LADRILLO);
      lienzo.circuloBorde(t.x, t.y, t.r, COL.TIZA);
      lienzo.circuloRelleno(t.x, t.y, 2, COL.BARRO);
    }

    // Canicas
    for (const c of this.canicas) {
      lienzo.circuloRelleno(c.x, c.y, c.r, c.color);
      lienzo.circuloBorde(c.x, c.y, c.r, COL.NOCHE);
      lienzo.pixel(c.x - 1, c.y - 1, COL.TIZA);
    }

    // Mira punteada de 24 px al apuntar o cargar
    if (this.fase === 'apuntando' || this.fase === 'cargando') {
      const rad = (this.angulo * Math.PI) / 180;
      const mx = this.tirita.x + Math.cos(rad) * 24;
      const my = this.tirita.y + Math.sin(rad) * 24;
      lienzo.lineaPunteada(this.tirita.x, this.tirita.y, mx, my, 3, 2, COL.AMARILLO);
    }

    // Tirita del jugador
    lienzo.circuloRelleno(this.tirita.x, this.tirita.y, this.tirita.r, COL.CELESTE);
    lienzo.circuloBorde(this.tirita.x, this.tirita.y, this.tirita.r, COL.NOCHE);
    lienzo.pixel(this.tirita.x - 1, this.tirita.y - 2, COL.TIZA);
    lienzo.pixel(this.tirita.x - 2, this.tirita.y - 1, COL.TIZA);

    // Barra de fuerza visible al cargar
    if (this.fase === 'cargando') {
      lienzo.rect(110, 206, 100, 8, COL.NOCHE);
      lienzo.rectBorde(110, 206, 100, 8, COL.TIZA);
      const w = Math.round(96 * this.fuerza);
      const colFuerza = this.fuerza > 0.75 ? COL.ROJO : this.fuerza > 0.4 ? COL.AMARILLO : COL.MENTA;
      lienzo.rect(112, 208, w, 4, colFuerza);
    }

    // HUD superior
    const idx = this.turno - 1;
    dibujarTexto(lienzo, `J${this.turno} ${String(this.puntaje[idx]).padStart(5, '0')}`, 6, 7, COL.TIZA);
    dibujarTexto(lienzo, `RONDA ${this.ronda}`, 110, 7, COL.AMARILLO);
    dibujarTexto(lienzo, `TIROS:${this.tiros[idx]}`, 206, 7, COL.CELESTE);
    if (this.es2J) {
      dibujarTexto(lienzo, `T${this.turno}`, 296, 7, COL.MENTA);
    }

    if (this.avisoTicks > 0) {
      dibujarTextoCentrado(lienzo, this.avisoTexto, 160, 32, COL.AMARILLO, 1, COL.NOCHE);
    }

    if (this.fase === 'preparados') {
      lienzo.rect(86, 102, 148, 32, COL.NOCHE);
      lienzo.rectBorde(86, 102, 148, 32, COL.AMARILLO);
      dibujarTextoCentrado(lienzo, 'PREPARADOS', 160, 114, COL.TIZA, 1);
    } else if (this.fase === 'ronda') {
      lienzo.rect(72, 98, 176, 36, COL.NOCHE);
      lienzo.rectBorde(72, 98, 176, 36, COL.MENTA);
      dibujarTextoCentrado(lienzo, `RONDA ${this.ronda} LIMPIA!`, 160, 112, COL.MENTA, 1);
    } else if (this.fase === 'pausa') {
      lienzo.rect(96, 102, 128, 32, COL.NOCHE);
      lienzo.rectBorde(96, 102, 128, 32, COL.TIZA);
      dibujarTextoCentrado(lienzo, 'PAUSA', 160, 114, COL.TIZA, 1);
    }

    lienzo.fijarDesplazamiento(0, 0);
  }
}
