import type { ColorGlobo, EstadoAcroPop } from '../nucleo/tipos';
import type { PRNG } from '../nucleo/prng';
import type { GestorEntrada } from '../motor/entrada';
import type { LienzoIndexado } from '../motor/lienzo';
import type { MotorAudio } from '../motor/audio';
import type { CartuchoRuntime } from './base';
import { COL } from '../nucleo/paleta';
import { dibujarTexto, dibujarTextoCentrado } from '../motor/fuente';
import {
  SPR_ACROBATA_REPOSO,
  SPR_ACROBATA_VUELO1,
  SPR_ACROBATA_VUELO2,
  SPR_AYUDANTE,
  SPR_CHISPA,
  SPR_CORAZON,
  SPR_GLOBO_NORMAL,
  SPR_GLOBO_PESADO,
  SPR_NUBE,
} from '../motor/sprites';

const DT = 1 / 60;
const LONA_Y = 216;
const TECHO_Y = 30;
const PARED_IZQ = 14;
const PARED_DER = 306;
const GRAVEDAD = 520;
const COLORES_GLOBO: readonly ColorGlobo[] = ['rojo', 'azul', 'amarillo'];

interface GloboInterno {
  id: number;
  baseX: number;
  x: number;
  y: number;
  faseOsc: number;
  color: ColorGlobo;
  pesado: boolean;
  impactos: number;
  contactoActivo: boolean;
  quietoTicks: number;
}

interface NubeInterna {
  x: number;
  y: number;
  vx: number;
}

interface ChispaPop {
  x: number;
  y: number;
  vida: number;
  color: number;
}

export class AcroPopJuego implements CartuchoRuntime<EstadoAcroPop> {
  readonly es2J: boolean;
  private readonly prng: PRNG;

  private fase: EstadoAcroPop['fase'] = 'preparados';
  private fasePreviaPausa: EstadoAcroPop['fase'] = 'esperando';
  private ticksPreparados = 84;
  private ticksOleada = 0;
  private tickAnim = 0;

  private oleada = 1;
  private cuota = 12;
  private reventados = 0;
  private publico = 10;
  private vidas: [number, number];
  private turno: 1 | 2 = 1;
  private puntaje: [number, number] = [0, 0];
  private umbralesVida: [number, number] = [0, 0];

  private racha = 0;
  private colorSeguido: { color: ColorGlobo | null; cuenta: number } = {
    color: null,
    cuenta: 0,
  };

  private lonaX = 160;
  private lonaAncho = 48;

  private acroX = 160;
  private acroY = LONA_Y;
  private acroVx = 0;
  private acroVy = 0;
  private enLona = true;

  private nextGloboId = 1;
  private globosCreadosOleada = 0;
  private timerSpawnGlobo = 0.6;
  private globos: GloboInterno[] = [];

  private timerNube = 3.0;
  private nubes: NubeInterna[] = [];
  private chispas: ChispaPop[] = [];
  private avisoComboTicks = 0;
  private avisoComboTexto = '';
  private shakeTicks = 0;

  constructor(prng: PRNG, es2J: boolean) {
    this.prng = prng;
    this.es2J = es2J;
    this.vidas = es2J ? [3, 3] : [3, 0];
    this.configurarOleada(1, false);
  }

  private anchoPorOleada(n: number): number {
    if (n <= 3) return 48;
    if (n <= 6) return 40;
    return 32;
  }

  private configurarOleada(n: number, mantenerFase = false): void {
    this.oleada = Math.max(1, n);
    this.cuota = 12 + 4 * (this.oleada - 1);
    this.reventados = 0;
    this.publico = 10;
    this.lonaAncho = this.anchoPorOleada(this.oleada);
    this.lonaX = Math.max(
      PARED_IZQ + this.lonaAncho / 2,
      Math.min(PARED_DER - this.lonaAncho / 2, this.lonaX)
    );
    this.globos = [];
    this.nubes = [];
    this.globosCreadosOleada = 0;
    this.timerSpawnGlobo = 0.4;
    this.timerNube = 2.5;
    this.racha = 0;
    this.colorSeguido = { color: null, cuenta: 0 };
    this.colocarEnLona();
    if (!mantenerFase && this.fase !== 'preparados') {
      this.fase = 'esperando';
    }
  }

  private colocarEnLona(): void {
    this.acroX = this.lonaX;
    this.acroY = LONA_Y;
    this.acroVx = 0;
    this.acroVy = 0;
    this.enLona = true;
  }

  saltarPreparados(): void {
    if (this.fase === 'preparados') {
      this.ticksPreparados = 0;
      this.fase = 'esperando';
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

  private revisarVidasExtra(idx: 0 | 1, audio?: MotorAudio): void {
    const p = this.puntaje[idx];
    if (this.umbralesVida[idx] < 1 && p >= 5000) {
      this.umbralesVida[idx] = 1;
      if (this.vidas[idx] < 5) {
        this.vidas[idx] += 1;
        audio?.sfx('churro');
      }
    }
    if (this.umbralesVida[idx] < 2 && p >= 15000) {
      this.umbralesVida[idx] = 2;
      if (this.vidas[idx] < 5) {
        this.vidas[idx] += 1;
        audio?.sfx('churro');
      }
    }
  }

  private perderVida(audio: MotorAudio): void {
    const idx: 0 | 1 = this.turno === 1 ? 0 : 1;
    this.vidas[idx] = Math.max(0, this.vidas[idx] - 1);
    this.racha = 0;
    this.colorSeguido = { color: null, cuenta: 0 };
    this.shakeTicks = 8;
    audio.sfx('dano');

    if (this.es2J) {
      const otroIdx: 0 | 1 = idx === 0 ? 1 : 0;
      if (this.vidas[otroIdx] > 0) {
        this.turno = otroIdx === 0 ? 1 : 2;
      }
      if (this.vidas[0] <= 0 && this.vidas[1] <= 0) {
        this.fase = 'fin';
        audio.sfx('derrota');
        return;
      }
    } else if (this.vidas[0] <= 0) {
      this.fase = 'fin';
      audio.sfx('derrota');
      return;
    }

    this.colocarEnLona();
    this.fase = 'esperando';
  }

  private actualizarLona(entrada: GestorEntrada): void {
    const inp = entrada.jugador(this.turno);
    const minX = PARED_IZQ + this.lonaAncho / 2;
    const maxX = PARED_DER - this.lonaAncho / 2;
    const dragX = entrada.arrastreX();

    if (dragX !== null) {
      const objetivo = Math.max(minX, Math.min(maxX, dragX));
      const diff = objetivo - this.lonaX;
      const maxPaso = 600 * DT;
      if (Math.abs(diff) <= maxPaso) {
        this.lonaX = objetivo;
      } else {
        this.lonaX += Math.sign(diff) * maxPaso;
      }
    } else {
      let dir = 0;
      if (inp.izquierda) dir -= 1;
      if (inp.derecha) dir += 1;
      this.lonaX = Math.max(minX, Math.min(maxX, this.lonaX + dir * 280 * DT));
    }
  }

  private actualizarGlobosYNubes(audio: MotorAudio): void {
    // Aparicion de globos
    const intervalo = Math.max(0.6, 1.6 - 0.1 * (this.oleada - 1));
    this.timerSpawnGlobo -= DT;
    if (this.timerSpawnGlobo <= 0) {
      this.timerSpawnGlobo += intervalo;
      this.globosCreadosOleada += 1;
      const baseX = this.prng.rango(24, 296);
      const color = this.prng.elegir(COLORES_GLOBO);
      const pesado = this.oleada >= 3 && this.globosCreadosOleada % 6 === 0;
      this.globos.push({
        id: this.nextGloboId++,
        baseX,
        x: baseX,
        y: 244,
        faseOsc: this.prng.rango(0, Math.PI * 2),
        color,
        pesado,
        impactos: pesado ? 2 : 1,
        contactoActivo: false,
        quietoTicks: 0,
      });
    }

    // Movimiento de globos y escape
    const velSubida = Math.min(45, 18 + 3 * (this.oleada - 1));
    for (let i = this.globos.length - 1; i >= 0; i--) {
      const g = this.globos[i];
      if (g.quietoTicks > 0) {
        g.quietoTicks -= 1;
      } else {
        g.y -= velSubida * DT;
        g.faseOsc += Math.PI * DT; // periodo 2 s (2*PI / 2 = PI rad/s)
        g.x = Math.max(PARED_IZQ + 5, Math.min(PARED_DER - 5, g.baseX + 6 * Math.sin(g.faseOsc)));
      }

      // Borde inferior (y + 6) pasa y = 30 => y <= 24
      if (g.y + 6 <= TECHO_Y) {
        this.globos.splice(i, 1);
        this.publico -= 1;
        audio.sfx('escape');
        if (this.publico <= 0) {
          this.publico = 10;
          this.perderVida(audio);
          if (this.fase === 'fin') return;
        }
      }
    }

    // Nubes desde oleada 5
    if (this.oleada >= 5) {
      this.timerNube -= DT;
      if (this.timerNube <= 0 && this.nubes.length < 1) {
        this.timerNube = 5.5;
        const desdeIzq = this.prng.next() < 0.5;
        this.nubes.push({
          x: desdeIzq ? -14 : 334,
          y: this.prng.rango(60, 140),
          vx: desdeIzq ? 40 : -40,
        });
      }
      for (let i = this.nubes.length - 1; i >= 0; i--) {
        const n = this.nubes[i];
        n.x += n.vx * DT;
        if (n.x < -30 || n.x > 350) {
          this.nubes.splice(i, 1);
        }
      }
    }
  }

  paso(entrada: GestorEntrada, audio: MotorAudio, _reducirMovimiento: boolean): void {
    if (this.fase === 'pausa' || this.fase === 'fin') return;
    this.tickAnim += 1;
    if (this.shakeTicks > 0) this.shakeTicks -= 1;
    if (this.avisoComboTicks > 0) this.avisoComboTicks -= 1;

    for (let i = this.chispas.length - 1; i >= 0; i--) {
      this.chispas[i].vida -= 1;
      if (this.chispas[i].vida <= 0) this.chispas.splice(i, 1);
    }

    if (this.fase === 'preparados') {
      this.ticksPreparados -= 1;
      if (this.ticksPreparados <= 0) {
        this.fase = 'esperando';
      }
      return;
    }

    if (this.fase === 'oleada') {
      this.ticksOleada -= 1;
      if (this.ticksOleada <= 0) {
        this.configurarOleada(this.oleada + 1, false);
      }
      return;
    }

    this.actualizarLona(entrada);
    const inp = entrada.jugador(this.turno);

    if (this.fase === 'esperando') {
      this.acroX = this.lonaX;
      this.acroY = LONA_Y;
      this.acroVx = 0;
      this.acroVy = 0;
      this.enLona = true;

      this.actualizarGlobosYNubes(audio);
      if (this.estaEnFin()) return;

      if (inp.recienPulsado.A || inp.A) {
        this.acroVy = -420;
        this.acroVx = 0;
        this.enLona = false;
        this.fase = 'jugando';
        audio.sfx('rebote');
      }
      return;
    }

    // Fase 'jugando'
    this.actualizarGlobosYNubes(audio);
    if (this.estaEnFin()) return;

    const prevY = this.acroY;
    this.acroVy += GRAVEDAD * DT;
    this.acroX += this.acroVx * DT;
    this.acroY += this.acroVy * DT;

    // Paredes
    if (this.acroX < PARED_IZQ) {
      this.acroX = PARED_IZQ;
      this.acroVx = Math.abs(this.acroVx);
      audio.sfx('borde');
    } else if (this.acroX > PARED_DER) {
      this.acroX = PARED_DER;
      this.acroVx = -Math.abs(this.acroVx);
      audio.sfx('borde');
    }

    // Techo
    if (this.acroY < TECHO_Y) {
      this.acroY = TECHO_Y;
      this.acroVy = Math.abs(this.acroVy) * 0.6;
      audio.sfx('borde');
    }

    // Rebote en lona
    if (
      this.acroVy > 0 &&
      prevY <= LONA_Y &&
      this.acroY >= LONA_Y &&
      Math.abs(this.acroX - this.lonaX) <= this.lonaAncho / 2 + 3
    ) {
      this.acroY = LONA_Y;
      this.acroVy = -(420 + 5 * Math.min(this.oleada - 1, 4));
      const off = Math.max(-1, Math.min(1, (this.acroX - this.lonaX) / (this.lonaAncho / 2)));
      let nvx = Math.max(-220, Math.min(220, 0.35 * this.acroVx + 170 * off));
      if (Math.abs(off) < 0.08 && Math.abs(this.acroVx) < 5) {
        nvx = this.prng.next() < 0.5 ? -20 : 20;
      }
      this.acroVx = nvx;
      this.racha = 0;
      this.colorSeguido = { color: null, cuenta: 0 };
      audio.sfx('rebote');
    }

    // Colision con nubes
    for (let i = 0; i < this.nubes.length; i++) {
      const n = this.nubes[i];
      if (Math.abs(this.acroX - n.x) <= 16 && Math.abs(this.acroY - n.y) <= 10) {
        this.acroVy = 120;
        audio.sfx('nube');
      }
    }

    // Colision con globos (el acrobata los atraviesa)
    const idxJugador: 0 | 1 = this.turno === 1 ? 0 : 1;
    for (let i = this.globos.length - 1; i >= 0; i--) {
      const g = this.globos[i];
      const toca = Math.abs(this.acroX - g.x) <= 11 && Math.abs(this.acroY - g.y) <= 14;
      if (toca) {
        if (!g.contactoActivo) {
          g.contactoActivo = true;
          g.impactos -= 1;
          if (g.impactos <= 0) {
            this.globos.splice(i, 1);
            this.racha = Math.min(8, this.racha + 1);
            const base = g.pesado ? 30 : 10;
            this.puntaje[idxJugador] += base * this.racha;
            this.reventados += 1;

            const colChispa =
              g.color === 'rojo' ? COL.ROJO : g.color === 'azul' ? COL.CELESTE : COL.AMARILLO;
            this.chispas.push({ x: g.x, y: g.y, vida: 12, color: colChispa });

            if (this.colorSeguido.color === g.color) {
              this.colorSeguido.cuenta += 1;
            } else {
              this.colorSeguido = { color: g.color, cuenta: 1 };
            }

            if (this.colorSeguido.cuenta >= 3) {
              this.puntaje[idxJugador] += 50;
              this.colorSeguido.cuenta = 0;
              this.avisoComboTexto = 'COMBO +50';
              this.avisoComboTicks = 45;
              audio.sfx('combo');
            } else {
              audio.sfx('pop');
            }

            this.revisarVidasExtra(idxJugador, audio);

            if (this.reventados >= this.cuota) {
              this.puntaje[idxJugador] += 100 * this.vidas[idxJugador];
              this.revisarVidasExtra(idxJugador, audio);
              this.globos = [];
              this.nubes = [];
              this.fase = 'oleada';
              this.ticksOleada = 45;
              audio.sfx('victoria');
              return;
            }
          } else {
            audio.sfx('pesado');
            this.chispas.push({ x: g.x, y: g.y, vida: 8, color: COL.TIZA });
          }
        }
      } else {
        g.contactoActivo = false;
      }
    }

    // Caida al suelo
    if (this.acroY > 240) {
      this.perderVida(audio);
    }
  }

  estado(): EstadoAcroPop {
    return {
      fase: this.fase,
      oleada: this.oleada,
      cuota: this.cuota,
      reventados: this.reventados,
      publico: this.publico,
      vidas: [this.vidas[0], this.vidas[1]],
      turno: this.turno,
      puntaje: [this.puntaje[0], this.puntaje[1]],
      racha: this.racha,
      colorSeguido: {
        color: this.colorSeguido.color,
        cuenta: this.colorSeguido.cuenta,
      },
      lona: {
        x: Math.round(this.lonaX * 100) / 100,
        ancho: this.lonaAncho,
      },
      acrobata: {
        x: Math.round(this.acroX * 100) / 100,
        y: Math.round(this.acroY * 100) / 100,
        vx: Math.round(this.acroVx * 100) / 100,
        vy: Math.round(this.acroVy * 100) / 100,
        enLona: this.enLona,
      },
      globos: this.globos.map((g) => ({
        id: g.id,
        x: Math.round(g.x * 100) / 100,
        y: Math.round(g.y * 100) / 100,
        color: g.color,
        pesado: g.pesado,
        impactos: g.impactos,
      })),
      nubes: this.nubes.map((n) => ({
        x: Math.round(n.x * 100) / 100,
        y: Math.round(n.y * 100) / 100,
      })),
    };
  }

  fixture(nombre: string, ...args: unknown[]): void {
    this.saltarPreparados();
    switch (nombre) {
      case 'lanzarCentro': {
        this.lonaX = 160;
        this.acroX = 160;
        this.acroY = LONA_Y;
        this.acroVx = 0;
        this.acroVy = -420;
        this.enLona = false;
        this.fase = 'jugando';
        break;
      }
      case 'globo': {
        const x = Number(args[0] ?? 160);
        const y = Number(args[1] ?? 120);
        const colorArg = String(args[2] ?? 'rojo');
        const color: ColorGlobo =
          colorArg === 'azul' || colorArg === 'amarillo' ? colorArg : 'rojo';
        const pesado = Boolean(args[3]);
        this.globos.push({
          id: this.nextGloboId++,
          baseX: x,
          x,
          y,
          faseOsc: 0,
          color,
          pesado,
          impactos: pesado ? 2 : 1,
          contactoActivo: false,
          quietoTicks: 60,
        });
        this.acroX = x;
        this.acroY = y + 14;
        this.acroVx = 0;
        this.acroVy = -260;
        this.enLona = false;
        this.fase = 'jugando';
        break;
      }
      case 'escape': {
        this.globos.push({
          id: this.nextGloboId++,
          baseX: 160,
          x: 160,
          y: 25,
          faseOsc: 0,
          color: 'rojo',
          pesado: false,
          impactos: 1,
          contactoActivo: false,
          quietoTicks: 0,
        });
        break;
      }
      case 'cuota': {
        const faltan = Math.max(0, Math.floor(Number(args[0] ?? 1)));
        this.reventados = Math.max(0, this.cuota - faltan);
        break;
      }
      case 'oleada': {
        const n = Math.max(1, Math.floor(Number(args[0] ?? 1)));
        this.configurarOleada(n, false);
        break;
      }
      case 'puntaje': {
        const p = Math.max(0, Math.floor(Number(args[0] ?? 0)));
        const idx: 0 | 1 = this.turno === 1 ? 0 : 1;
        this.puntaje[idx] = p;
        this.revisarVidasExtra(idx);
        break;
      }
    }
  }

  dibujar(lienzo: LienzoIndexado, reducirMovimiento: boolean): void {
    const ox = !reducirMovimiento && this.shakeTicks > 0 ? (this.shakeTicks % 2 === 0 ? 2 : -2) : 0;
    lienzo.fijarDesplazamiento(ox, 0);

    // Cielo nocturno de feria de barrio
    lienzo.limpiar(COL.NOCHE);
    lienzo.rect(0, 0, 320, 26, COL.PIZARRA);
    lienzo.rect(0, 26, 320, 2, COL.VIOLETA);

    // Estrellas sutiles y guirnaldas de feria
    for (let i = 0; i < 18; i++) {
      const sx = (i * 37 + 19) % 300 + 10;
      const sy = 36 + ((i * 29) % 110);
      lienzo.pixel(sx, sy, i % 3 === 0 ? COL.AMARILLO : COL.GRIS);
    }

    // Siluetas de puestos de feria y carpas al fondo
    lienzo.rect(0, 224, 320, 16, COL.BARRO);
    lienzo.rect(0, 222, 320, 2, COL.LADRILLO);
    for (let x = 16; x < 304; x += 48) {
      lienzo.rect(x, 196, 34, 26, COL.PIZARRA);
      lienzo.rect(x - 2, 192, 38, 5, (x / 48) % 2 === 0 ? COL.VIOLETA : COL.VERDE);
    }

    // Postes laterales (paredes x=14 y x=306)
    lienzo.rect(0, 28, 12, 196, COL.PIZARRA);
    lienzo.rect(12, 28, 2, 196, COL.CEMENTO);
    lienzo.rect(306, 28, 2, 196, COL.CEMENTO);
    lienzo.rect(308, 28, 12, 196, COL.PIZARRA);

    // Guirnalda en techo y=30
    for (let x = 18; x < 302; x += 16) {
      const colLuz = (x / 16) % 3 === 0 ? COL.AMARILLO : (x / 16) % 3 === 1 ? COL.CORAL : COL.CELESTE;
      lienzo.rect(x, 29, 3, 3, colLuz);
    }

    // Nubes
    for (const n of this.nubes) {
      lienzo.sprite(SPR_NUBE, n.x - 12, n.y - 5, COL.TIZA, COL.GRIS, COL.CEMENTO);
    }

    // Globos
    for (const g of this.globos) {
      const c1 = g.color === 'rojo' ? COL.ROJO : g.color === 'azul' ? COL.AZUL : COL.AMARILLO;
      const spr = g.pesado && g.impactos > 1 ? SPR_GLOBO_PESADO : SPR_GLOBO_NORMAL;
      lienzo.sprite(spr, g.x - 5, g.y - 6, c1, COL.TIZA, COL.GRIS);
    }

    // Chispas de pop
    for (const ch of this.chispas) {
      lienzo.sprite(SPR_CHISPA, ch.x - 3, ch.y - 3, ch.color, COL.TIZA, COL.AMARILLO);
    }

    // Lona y dos ayudantes
    const half = Math.floor(this.lonaAncho / 2);
    const lx = Math.round(this.lonaX);
    lienzo.rect(lx - half, LONA_Y, this.lonaAncho, 4, COL.TIZA);
    lienzo.rect(lx - half + 2, LONA_Y + 1, this.lonaAncho - 4, 2, COL.ROJO);
    lienzo.sprite(SPR_AYUDANTE, lx - half - 9, LONA_Y - 2, COL.OCRE, COL.VERDE, COL.PIZARRA);
    lienzo.sprite(SPR_AYUDANTE, lx + half - 1, LONA_Y - 2, COL.OCRE, COL.VERDE, COL.PIZARRA, true);

    // Acrobata Pirueta
    const sprAcro = this.enLona
      ? SPR_ACROBATA_REPOSO
      : Math.floor(this.tickAnim / 6) % 2 === 0
        ? SPR_ACROBATA_VUELO1
        : SPR_ACROBATA_VUELO2;
    const cTraje = this.turno === 1 ? COL.CELESTE : COL.MENTA;
    lienzo.sprite(sprAcro, this.acroX - 8, this.acroY - 20, COL.OCRE, cTraje, COL.AMARILLO);

    // HUD superior (sin solapes en 320px)
    const idx = this.turno - 1;
    dibujarTexto(lienzo, `J${this.turno} ${String(this.puntaje[idx]).padStart(5, '0')}`, 6, 4, COL.TIZA);
    dibujarTexto(lienzo, `OL:${this.oleada}`, 90, 4, COL.AMARILLO);
    dibujarTexto(lienzo, `${this.reventados}/${this.cuota}`, 134, 4, COL.MENTA);

    // Barra de publico (10 bloques)
    dibujarTexto(lienzo, 'PUB', 184, 4, COL.GRIS);
    for (let i = 0; i < 10; i++) {
      lienzo.rect(206 + i * 5, 5, 4, 6, i < this.publico ? COL.MENTA : COL.NOCHE);
    }

    // Vidas (corazones)
    for (let i = 0; i < this.vidas[idx]; i++) {
      lienzo.sprite(SPR_CORAZON, 266 + i * 9, 4, COL.ROJO, COL.TIZA, COL.NOCHE);
    }

    // Racha y combo
    if (this.racha > 1) {
      dibujarTexto(lienzo, `X${this.racha}`, 6, 15, COL.AMARILLO);
    }
    if (this.avisoComboTicks > 0) {
      dibujarTextoCentrado(lienzo, this.avisoComboTexto, 160, 40, COL.AMARILLO, 1, COL.NOCHE);
    }

    // Overlays de fase
    if (this.fase === 'preparados') {
      lienzo.rect(86, 102, 148, 32, COL.NOCHE);
      lienzo.rectBorde(86, 102, 148, 32, COL.AMARILLO);
      dibujarTextoCentrado(lienzo, 'PREPARADOS', 160, 114, COL.TIZA, 1);
    } else if (this.fase === 'esperando') {
      dibujarTextoCentrado(lienzo, 'PULSA A PARA SALTAR', 160, 184, COL.AMARILLO, 1, COL.NOCHE);
    } else if (this.fase === 'oleada') {
      lienzo.rect(72, 98, 176, 36, COL.NOCHE);
      lienzo.rectBorde(72, 98, 176, 36, COL.MENTA);
      dibujarTextoCentrado(lienzo, `OLEADA ${this.oleada} LISTA!`, 160, 112, COL.MENTA, 1);
    } else if (this.fase === 'pausa') {
      lienzo.rect(96, 102, 128, 32, COL.NOCHE);
      lienzo.rectBorde(96, 102, 128, 32, COL.TIZA);
      dibujarTextoCentrado(lienzo, 'PAUSA', 160, 114, COL.TIZA, 1);
    }

    lienzo.fijarDesplazamiento(0, 0);
  }
}
