import type {
  AccionCalleBravo,
  ChurroEstado,
  EnemigoCalleBravoEstado,
  EstadoCalleBravo,
  JugadorCalleBravoEstado,
  TipoEnemigoCalleBravo,
} from '../nucleo/tipos';
import type { PRNG } from '../nucleo/prng';
import type { GestorEntrada } from '../motor/entrada';
import type { LienzoIndexado } from '../motor/lienzo';
import type { MotorAudio } from '../motor/audio';
import type { CartuchoRuntime } from './base';
import { COL } from '../nucleo/paleta';
import { dibujarTexto, dibujarTextoCentrado } from '../motor/fuente';
import {
  SPR_CHISPA,
  SPR_CHURRO,
  SPR_CORAZON,
  SPR_ENEMIGO_CAMINA1,
  SPR_ENEMIGO_CAMINA2,
  SPR_ENEMIGO_GOLPE,
  SPR_JEFE_CAMINA1,
  SPR_JEFE_CAMINA2,
  SPR_JEFE_GOLPE,
  SPR_LUCHADOR_CAMINA1,
  SPR_LUCHADOR_CAMINA2,
  SPR_LUCHADOR_HERIDO,
  SPR_LUCHADOR_PATADA,
  SPR_LUCHADOR_PUNO,
  SPR_LUCHADOR_QUIETO,
  SPR_LUCHADOR_SALTA,
} from '../motor/sprites';

const DT = 1 / 60;
const SUELO_Y = 204;
const VEL_JUGADOR = 95;
const SALTO_VY = -250;
const GRAVEDAD = 800;

const TICKS_PUNO = 17; // 0.28 s
const TICK_IMPACTO_PUNO = 5; // 0.08 s
const ALCANCE_PUNO = 20;

const TICKS_PATADA = 25; // 0.42 s
const TICK_IMPACTO_PATADA = 10; // 0.16 s
const ALCANCE_PATADA = 28;

const TICKS_INVULNERABLE = 78; // 1.3 s
const BAJAS_POR_TRAMO = 8;

interface JugadorInterno {
  n: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mirando: 1 | -1;
  corazones: number;
  puntaje: number;
  invulnerableTicks: number;
  accion: AccionCalleBravo;
  ataqueTicks: number;
  ataqueTipo: 'puno' | 'patada' | null;
  ataqueConecto: boolean;
  heridoTicks: number;
  caidoTicks: number;
  fueraDeEscena: boolean;
  cuadro: number;
  animTicks: number;
}

interface EnemigoInterno {
  id: number;
  tipo: TipoEnemigoCalleBravo;
  x: number;
  y: number;
  pv: number;
  vel: number;
  puntos: number;
  alcance: number;
  mirando: 1 | -1;
  quietoTicks: number;
  avisandoTicks: number;
  avisoDuracion: number;
  golpeTicks: number;
  cooldownTicks: number;
  animTicks: number;
}

interface ChispaGolpe {
  x: number;
  y: number;
  vida: number;
}

export class CalleBravoJuego implements CartuchoRuntime<EstadoCalleBravo> {
  readonly es2J: boolean;
  private readonly prng: PRNG;

  private fase: EstadoCalleBravo['fase'] = 'preparados';
  private fasePreviaPausa: EstadoCalleBravo['fase'] = 'jugando';
  private ticksPreparados = 84;
  private ticksScroll = 0;

  private tramo = 1;
  private bajasTramo = 0;
  private bajasTotales = 0;
  private proximaBajaJefe = 10;
  private jefesEnCola = 0;
  private ticksJugados = 0;
  private hitstop = 0;
  private shakeTicks = 0;

  private jugadores: JugadorInterno[];
  private enemigos: EnemigoInterno[] = [];
  private churros: ChurroEstado[] = [];
  private chispas: ChispaGolpe[] = [];

  private nextEnemigoId = 1;
  private timerSpawn = 2.3;

  constructor(prng: PRNG, es2J: boolean) {
    this.prng = prng;
    this.es2J = es2J;
    this.jugadores = [this.crearJugador(1, es2J ? 140 : 120)];
    if (es2J) {
      this.jugadores.push(this.crearJugador(2, 180));
    }
  }

  private crearJugador(n: 1 | 2, x: number): JugadorInterno {
    return {
      n,
      x,
      y: SUELO_Y,
      vx: 0,
      vy: 0,
      mirando: 1,
      corazones: 5,
      puntaje: 0,
      invulnerableTicks: 0,
      accion: 'quieto',
      ataqueTicks: 0,
      ataqueTipo: null,
      ataqueConecto: false,
      heridoTicks: 0,
      caidoTicks: 0,
      fueraDeEscena: false,
      cuadro: 0,
      animTicks: 0,
    };
  }

  saltarPreparados(): void {
    if (this.fase === 'preparados') {
      this.ticksPreparados = 0;
      this.fase = 'jugando';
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
    return 1;
  }

  puntajes(): [number, number] {
    return [this.jugadores[0]?.puntaje ?? 0, this.jugadores[1]?.puntaje ?? 0];
  }

  private crearEnemigo(
    tipo: TipoEnemigoCalleBravo,
    x: number,
    y: number,
    quietoTicks = 0
  ): EnemigoInterno {
    const pvJefe = 14 + 2 * Math.floor(this.bajasTotales / 20);
    const config =
      tipo === 'maton'
        ? { pv: 2, vel: 38, puntos: 100, alcance: 20, aviso: 24 }
        : tipo === 'rapido'
          ? { pv: 1, vel: 72, puntos: 150, alcance: 18, aviso: 18 }
          : tipo === 'bruto'
            ? { pv: 5, vel: 26, puntos: 300, alcance: 24, aviso: 32 }
            : { pv: pvJefe, vel: 46, puntos: 1000, alcance: 26, aviso: 26 };

    return {
      id: this.nextEnemigoId++,
      tipo,
      x,
      y,
      pv: config.pv,
      vel: config.vel,
      puntos: config.puntos,
      alcance: config.alcance,
      mirando: x > 160 ? -1 : 1,
      quietoTicks,
      avisandoTicks: 0,
      avisoDuracion: config.aviso,
      golpeTicks: 0,
      cooldownTicks: 0,
      animTicks: 0,
    };
  }

  private aplicarDanoJugador(j: JugadorInterno, dano: number, audio?: MotorAudio): void {
    if (j.corazones <= 0 || j.invulnerableTicks > 0) return;
    j.corazones = Math.max(0, j.corazones - dano);
    j.invulnerableTicks = TICKS_INVULNERABLE;
    j.heridoTicks = 14;
    if (j.corazones <= 0 || (!j.ataqueTipo && j.y >= SUELO_Y && Math.abs(j.vx) <= 0.1)) {
      j.accion = 'herido';
    }
    audio?.sfx('dano');

    if (j.corazones <= 0) {
      j.ataqueTicks = 0;
      j.ataqueTipo = null;
      j.caidoTicks = 60;
      const todosMuertos = this.jugadores.every((p) => p.corazones <= 0);
      if (todosMuertos) {
        this.fase = 'fin';
        audio?.sfx('derrota');
      }
    }
  }

  private actualizarJugador(j: JugadorInterno, entrada: GestorEntrada, audio: MotorAudio): void {
    if (j.corazones <= 0) {
      if (j.caidoTicks > 0) {
        j.caidoTicks -= 1;
        if (j.caidoTicks <= 0) {
          j.fueraDeEscena = true;
        }
      }
      j.vx = 0;
      j.vy = 0;
      return;
    }

    if (j.invulnerableTicks > 0) j.invulnerableTicks -= 1;
    if (j.heridoTicks > 0) j.heridoTicks -= 1;

    const inp = entrada.jugador(j.n);

    // Iniciar ataque si no esta atacando
    if (j.ataqueTicks <= 0) {
      if (inp.recienPulsado.B) {
        j.ataqueTipo = 'patada';
        j.ataqueTicks = TICKS_PATADA;
        j.ataqueConecto = false;
        j.heridoTicks = 0;
        j.accion = 'patada';
        j.cuadro = 0;
        audio.sfx('patada');
      } else if (inp.recienPulsado.A) {
        j.ataqueTipo = 'puno';
        j.ataqueTicks = TICKS_PUNO;
        j.ataqueConecto = false;
        j.heridoTicks = 0;
        j.accion = 'puno';
        j.cuadro = 0;
        audio.sfx('puno');
      }
    }

    // Movimiento horizontal
    let dirX = 0;
    if (j.ataqueTicks <= 0) {
      if (inp.izquierda) dirX -= 1;
      if (inp.derecha) dirX += 1;
      if (dirX !== 0) {
        j.mirando = dirX > 0 ? 1 : -1;
        j.heridoTicks = 0;
      }
    }
    j.vx = dirX * VEL_JUGADOR;
    j.x = Math.max(16, Math.min(304, j.x + j.vx * DT));

    // Salto y gravedad
    if (j.y >= SUELO_Y && inp.recienPulsado.arriba && j.ataqueTicks <= 0) {
      j.vy = SALTO_VY;
      j.heridoTicks = 0;
      audio.sfx('salto');
    }
    if (j.y < SUELO_Y || j.vy < 0) {
      j.vy += GRAVEDAD * DT;
      j.y += j.vy * DT;
      if (j.y >= SUELO_Y) {
        j.y = SUELO_Y;
        j.vy = 0;
      }
    }

    // Evaluacion de golpe activo
    if (j.ataqueTicks > 0 && j.ataqueTipo) {
      const durTotal = j.ataqueTipo === 'puno' ? TICKS_PUNO : TICKS_PATADA;
      const tickImpacto = j.ataqueTipo === 'puno' ? TICK_IMPACTO_PUNO : TICK_IMPACTO_PATADA;
      const transcurrido = durTotal - j.ataqueTicks + 1;

      if (!j.ataqueConecto && transcurrido >= tickImpacto) {
        const alcance = j.ataqueTipo === 'puno' ? ALCANCE_PUNO : ALCANCE_PATADA;
        const dano = j.ataqueTipo === 'puno' ? 1 : 2;
        const empuje = j.ataqueTipo === 'puno' ? 10 : 22;

        let golpeo = false;
        for (let i = this.enemigos.length - 1; i >= 0; i--) {
          const e = this.enemigos[i];
          const dxFirmado = (e.x - j.x) * j.mirando;
          const dy = Math.abs(j.y - e.y);
          if (dxFirmado >= -4 && dxFirmado <= alcance && dy < 26) {
            golpeo = true;
            e.pv -= dano;
            e.x = Math.max(10, Math.min(310, e.x + j.mirando * empuje));
            e.avisandoTicks = 0;
            this.chispas.push({ x: (j.x + e.x) / 2, y: e.y - 16, vida: 10 });

            if (e.pv <= 0) {
              this.registrarBaja(e, j, audio);
              this.enemigos.splice(i, 1);
            }
          }
        }

        if (golpeo) {
          j.ataqueConecto = true;
          this.hitstop = 4;
          if (j.ataqueTipo === 'patada') {
            this.shakeTicks = 6;
          }
          audio.sfx(j.ataqueTipo === 'patada' ? 'patada' : 'puno');
        }
      }

      j.ataqueTicks -= 1;
      if (j.ataqueTicks <= 0) {
        j.ataqueTipo = null;
      }
    }

    // Accion y cuadro de animacion
    j.animTicks += 1;
    if (j.ataqueTipo) {
      j.accion = j.ataqueTipo;
      j.cuadro = 1;
    } else if (j.y < SUELO_Y) {
      j.accion = 'salta';
      j.cuadro = 0;
    } else if (Math.abs(j.vx) > 0.1) {
      j.accion = 'camina';
      j.cuadro = Math.floor(j.animTicks / 8) % 2;
    } else if (j.heridoTicks > 0) {
      j.accion = 'herido';
      j.cuadro = 0;
    } else {
      j.accion = 'quieto';
      j.cuadro = 0;
    }
  }

  private registrarBaja(e: EnemigoInterno, autor: JugadorInterno, audio: MotorAudio): void {
    autor.puntaje += e.puntos;
    this.bajasTotales += 1;
    this.bajasTramo += 1;

    while (this.bajasTotales >= this.proximaBajaJefe) {
      this.jefesEnCola += 1;
      this.proximaBajaJefe += 12;
    }

    if (e.tipo === 'bruto' || e.tipo === 'jefe') {
      this.churros.push({ x: e.x, y: SUELO_Y, vida: 8 });
    }

    if (this.bajasTramo >= BAJAS_POR_TRAMO) {
      this.fase = 'desplazando';
      this.ticksScroll = 60;
      audio.sfx('victoria');
    }
  }

  private actualizarEnemigos(audio: MotorAudio): void {
    const t = this.ticksJugados / 60;

    // Aparicion de jefe en cola
    if (this.jefesEnCola > 0 && !this.enemigos.some((e) => e.tipo === 'jefe')) {
      this.jefesEnCola -= 1;
      const ladoDer = this.prng.next() < 0.5;
      this.enemigos.push(this.crearEnemigo('jefe', ladoDer ? 306 : 14, SUELO_Y));
    }

    // Aparicion regular
    const tope = 2 + Math.min(3, Math.floor(t / 25)) + (this.jugadores.length - 1);
    const intervalo = Math.max(0.7, 2.3 - 0.02 * t);
    this.timerSpawn -= DT;
    if (this.timerSpawn <= 0) {
      this.timerSpawn += intervalo;
      if (this.enemigos.length < tope) {
        const elegibles: TipoEnemigoCalleBravo[] = ['maton'];
        if (t >= 10) elegibles.push('rapido');
        if (t >= 25) elegibles.push('bruto');
        const tipo = this.prng.elegir(elegibles);
        const ladoDer = this.prng.next() < 0.5;
        this.enemigos.push(this.crearEnemigo(tipo, ladoDer ? 308 : 12, SUELO_Y));
      }
    }

    const vivos = this.jugadores.filter((j) => j.corazones > 0 && !j.fueraDeEscena);
    if (vivos.length === 0) return;

    for (const e of this.enemigos) {
      e.animTicks += 1;
      if (e.quietoTicks > 0) {
        e.quietoTicks -= 1;
        continue;
      }
      if (e.cooldownTicks > 0) e.cooldownTicks -= 1;
      if (e.golpeTicks > 0) e.golpeTicks -= 1;

      // Buscar jugador vivo mas cercano
      let objetivo = vivos[0];
      let mejorDist = Math.abs(objetivo.x - e.x);
      for (let i = 1; i < vivos.length; i++) {
        const d = Math.abs(vivos[i].x - e.x);
        if (d < mejorDist) {
          mejorDist = d;
          objetivo = vivos[i];
        }
      }

      const dx = objetivo.x - e.x;
      e.mirando = dx >= 0 ? 1 : -1;

      if (e.avisandoTicks > 0) {
        e.avisandoTicks -= 1;
        if (e.avisandoTicks === 0) {
          e.golpeTicks = 12;
          e.cooldownTicks = 30;
          if (Math.abs(objetivo.x - e.x) <= e.alcance + 4 && Math.abs(objetivo.y - e.y) < 26) {
            this.aplicarDanoJugador(objetivo, 1, audio);
            if (this.fase === 'fin') return;
          }
        }
        continue;
      }

      if (Math.abs(dx) <= e.alcance) {
        if (e.cooldownTicks <= 0) {
          e.avisandoTicks = e.avisoDuracion;
        }
      } else {
        e.x = Math.max(10, Math.min(310, e.x + Math.sign(dx) * e.vel * DT));
      }
    }
  }

  private actualizarChurros(audio: MotorAudio): void {
    for (let i = this.churros.length - 1; i >= 0; i--) {
      const ch = this.churros[i];
      ch.vida -= DT;
      if (ch.vida <= 0) {
        this.churros.splice(i, 1);
        continue;
      }
      for (const j of this.jugadores) {
        if (j.corazones > 0 && !j.fueraDeEscena && j.corazones < 5) {
          if (Math.abs(j.x - ch.x) <= 18 && Math.abs(j.y - ch.y) < 26) {
            j.corazones = Math.min(5, j.corazones + 1);
            this.churros.splice(i, 1);
            audio.sfx('churro');
            break;
          }
        }
      }
    }
  }

  paso(entrada: GestorEntrada, audio: MotorAudio, _reducirMovimiento: boolean): void {
    if (this.fase === 'pausa' || this.fase === 'fin') return;
    if (this.shakeTicks > 0) this.shakeTicks -= 1;

    for (let i = this.chispas.length - 1; i >= 0; i--) {
      this.chispas[i].vida -= 1;
      if (this.chispas[i].vida <= 0) this.chispas.splice(i, 1);
    }

    if (this.fase === 'preparados') {
      this.ticksPreparados -= 1;
      if (this.ticksPreparados <= 0) {
        this.fase = 'jugando';
      }
      return;
    }

    if (this.fase === 'desplazando') {
      this.ticksScroll -= 1;
      if (this.ticksScroll <= 0) {
        this.tramo += 1;
        this.bajasTramo = 0;
        this.hitstop = 0;
        this.enemigos = [];
        this.churros = [];
        for (const j of this.jugadores) {
          if (j.corazones > 0) {
            j.x = j.n === 1 ? 80 : 54;
            j.y = SUELO_Y;
            j.vx = 0;
            j.vy = 0;
            j.ataqueTicks = 0;
            j.ataqueTipo = null;
            j.ataqueConecto = false;
            j.heridoTicks = 0;
            j.accion = 'quieto';
          }
        }
        this.fase = 'jugando';
      }
      return;
    }

    // Hitstop congela simulacion de combate durante 4 ticks
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }

    this.ticksJugados += 1;

    for (const j of this.jugadores) {
      this.actualizarJugador(j, entrada, audio);
      if (this.fase !== 'jugando') return;
    }

    if (this.hitstop > 0) return;

    this.actualizarEnemigos(audio);
    if (this.fase !== 'jugando') return;

    this.actualizarChurros(audio);
  }

  estado(): EstadoCalleBravo {
    return {
      fase: this.fase,
      tramo: this.tramo,
      bajasTramo: this.bajasTramo,
      t: Math.round((this.ticksJugados / 60) * 1000) / 1000,
      hitstop: this.hitstop,
      jugadores: this.jugadores.map(
        (j): JugadorCalleBravoEstado => ({
          n: j.n,
          x: Math.round(j.x * 100) / 100,
          y: Math.round(j.y * 100) / 100,
          vx: Math.round(j.vx * 100) / 100,
          vy: Math.round(j.vy * 100) / 100,
          corazones: j.corazones,
          puntaje: j.puntaje,
          invulnerable: j.invulnerableTicks > 0,
          accion: j.accion,
          cuadro: j.cuadro,
        })
      ),
      enemigos: this.enemigos.map(
        (e): EnemigoCalleBravoEstado => ({
          id: e.id,
          tipo: e.tipo,
          x: Math.round(e.x * 100) / 100,
          y: Math.round(e.y * 100) / 100,
          pv: e.pv,
          avisando: e.avisandoTicks > 0,
        })
      ),
      churros: this.churros.map((c) => ({
        x: Math.round(c.x * 100) / 100,
        y: Math.round(c.y * 100) / 100,
        vida: Math.round(c.vida * 100) / 100,
      })),
    };
  }

  fixture(nombre: string, ...args: unknown[]): void {
    this.saltarPreparados();
    const j1 = this.jugadores[0];
    switch (nombre) {
      case 'enemigo': {
        const tipoArg = String(args[0] ?? 'maton');
        const tipo: TipoEnemigoCalleBravo =
          tipoArg === 'rapido' || tipoArg === 'bruto' || tipoArg === 'jefe'
            ? tipoArg
            : 'maton';
        const dx = Number(args[1] ?? 20);
        const dy = Number(args[2] ?? 0);
        const x = Math.max(10, Math.min(310, j1.x + dx));
        const y = SUELO_Y + dy;
        this.enemigos.push(this.crearEnemigo(tipo, x, y, 60));
        break;
      }
      case 'bajas': {
        const n = Math.max(0, Math.floor(Number(args[0] ?? 1)));
        this.bajasTotales += n;
        this.bajasTramo += n;
        break;
      }
      case 'churro': {
        const dx = Number(args[0] ?? 16);
        const x = Math.max(12, Math.min(308, j1.x + dx));
        this.churros.push({ x, y: SUELO_Y, vida: 8 });
        break;
      }
      case 'herir': {
        const n = Number(args[0] ?? 1);
        const j = this.jugadores.find((p) => p.n === n) ?? j1;
        this.aplicarDanoJugador(j, 1);
        break;
      }
    }
  }

  private dibujarEscenario(lienzo: LienzoIndexado, scrollPx: number): void {
    const tema = (this.tramo - 1) % 3;
    const cielo = tema === 0 ? COL.PIZARRA : tema === 1 ? COL.AZUL : COL.NOCHE;
    lienzo.limpiar(cielo);

    // Franja HUD superior
    lienzo.rect(0, 0, 320, 26, COL.NOCHE);
    lienzo.rect(0, 26, 320, 2, COL.LADRILLO);

    // Edificios y detalles de barrio con desplazamiento suave
    const baseOff = -(scrollPx % 320);
    for (let rep = 0; rep < 2; rep++) {
      const bx = baseOff + rep * 320;
      if (tema === 0) {
        // Mercadito del barrio
        for (let i = 0; i < 4; i++) {
          const x = bx + i * 80 + 6;
          lienzo.rect(x, 82, 68, 96, COL.LADRILLO);
          lienzo.rect(x - 2, 76, 72, 10, i % 2 === 0 ? COL.VERDE : COL.ROJO);
          lienzo.rect(x + 8, 98, 52, 24, COL.BARRO);
          lienzo.rect(x + 12, 102, 44, 16, COL.OCRE);
        }
      } else if (tema === 1) {
        // Canchita de barrio
        lienzo.rect(bx, 110, 320, 68, COL.PIZARRA);
        for (let x = bx; x < bx + 320; x += 16) {
          lienzo.rect(x, 110, 1, 68, COL.GRIS);
        }
        for (let y = 118; y < 178; y += 16) {
          lienzo.rect(bx, y, 320, 1, COL.GRIS);
        }
        // Tablero de aro
        lienzo.rect(bx + 144, 68, 32, 22, COL.TIZA);
        lienzo.rectBorde(bx + 150, 74, 20, 12, COL.ROJO);
        lienzo.rect(bx + 158, 90, 4, 88, COL.CEMENTO);
      } else {
        // Azoteas nocturnas
        for (let i = 0; i < 5; i++) {
          const x = bx + i * 64;
          const h = 44 + ((i * 23) % 42);
          lienzo.rect(x + 4, 178 - h, 56, h, COL.PIZARRA);
          lienzo.rect(x + 14, 178 - h + 10, 8, 10, COL.AMARILLO);
          lienzo.rect(x + 34, 178 - h + 10, 8, 10, COL.OCRE);
        }
      }
    }

    // Vereda y calle (suelo en y = 204)
    lienzo.rect(0, 178, 320, 34, COL.CEMENTO);
    lienzo.rect(0, 178, 320, 2, COL.GRIS);
    lienzo.rect(0, 212, 320, 28, COL.PIZARRA);
    for (let x = ((baseOff % 32) + 32) % 32; x < 320; x += 32) {
      lienzo.rect(x, 224, 16, 3, COL.AMARILLO);
    }
  }

  dibujar(lienzo: LienzoIndexado, reducirMovimiento: boolean): void {
    const ox = !reducirMovimiento && this.shakeTicks > 0 ? (this.shakeTicks % 2 === 0 ? 2 : -2) : 0;
    lienzo.fijarDesplazamiento(ox, 0);

    const scrollPx =
      this.fase === 'desplazando' ? Math.round(((60 - this.ticksScroll) / 60) * 320) : 0;
    this.dibujarEscenario(lienzo, scrollPx);

    // Churros
    for (const ch of this.churros) {
      lienzo.sprite(SPR_CHURRO, ch.x - 6, ch.y - 8, COL.OCRE, COL.LADRILLO, COL.TIZA);
    }

    // Enemigos
    for (const e of this.enemigos) {
      const esGrande = e.tipo === 'bruto' || e.tipo === 'jefe';
      const camina2 = Math.floor(e.animTicks / 10) % 2 === 1;
      const spr = esGrande
        ? e.golpeTicks > 0
          ? SPR_JEFE_GOLPE
          : camina2
            ? SPR_JEFE_CAMINA2
            : SPR_JEFE_CAMINA1
        : e.golpeTicks > 0
          ? SPR_ENEMIGO_GOLPE
          : camina2
            ? SPR_ENEMIGO_CAMINA2
            : SPR_ENEMIGO_CAMINA1;
      const alto = esGrande ? 32 : 26;
      const parpadeoAviso = e.avisandoTicks > 0 && Math.floor(e.avisandoTicks / 4) % 2 === 0;
      const cPiel = parpadeoAviso ? COL.CORAL : COL.OCRE;
      const cRopa =
        parpadeoAviso
          ? COL.AMARILLO
          : e.tipo === 'maton'
            ? COL.ROJO
            : e.tipo === 'rapido'
              ? COL.CELESTE
              : e.tipo === 'bruto'
                ? COL.LADRILLO
                : COL.VIOLETA;
      const cDetalle = parpadeoAviso ? COL.TIZA : COL.NOCHE;
      lienzo.sprite(spr, e.x - 8, e.y - alto + 4, cPiel, cRopa, cDetalle, e.mirando < 0);

      // Barra de vida del jefe
      if (e.tipo === 'jefe') {
        lienzo.rect(e.x - 10, e.y - alto - 2, 20, 3, COL.NOCHE);
        const w = Math.max(1, Math.min(18, e.pv));
        lienzo.rect(e.x - 9, e.y - alto - 1, w, 1, COL.ROJO);
      }
    }

    // Jugadores
    for (const j of this.jugadores) {
      if (j.fueraDeEscena) continue;
      // Parpadeo durante invulnerabilidad o caida
      if (j.corazones <= 0 && Math.floor(j.caidoTicks / 5) % 2 === 0) continue;
      if (j.invulnerableTicks > 0 && Math.floor(j.invulnerableTicks / 4) % 2 === 0) continue;

      const spr =
        j.accion === 'herido'
          ? SPR_LUCHADOR_HERIDO
          : j.accion === 'puno'
            ? SPR_LUCHADOR_PUNO
            : j.accion === 'patada'
              ? SPR_LUCHADOR_PATADA
              : j.accion === 'salta'
                ? SPR_LUCHADOR_SALTA
                : j.accion === 'camina'
                  ? j.cuadro === 0
                    ? SPR_LUCHADOR_CAMINA1
                    : SPR_LUCHADOR_CAMINA2
                  : SPR_LUCHADOR_QUIETO;

      const cTraje = j.n === 1 ? COL.AZUL : COL.VERDE;
      const cDetalle = j.n === 1 ? COL.TIZA : COL.MENTA;
      lienzo.sprite(spr, j.x - 8, j.y - 26, COL.OCRE, cTraje, cDetalle, j.mirando < 0);
    }

    // Chispas de golpe
    for (const ch of this.chispas) {
      lienzo.sprite(SPR_CHISPA, ch.x - 3, ch.y - 3, COL.AMARILLO, COL.TIZA, COL.CORAL);
    }

    // HUD superior
    const j1 = this.jugadores[0];
    dibujarTexto(lienzo, `J1 ${String(j1.puntaje).padStart(5, '0')}`, 6, 4, COL.TIZA);
    for (let i = 0; i < j1.corazones; i++) {
      lienzo.sprite(SPR_CORAZON, 6 + i * 9, 14, COL.ROJO, COL.TIZA, COL.NOCHE);
    }

    dibujarTextoCentrado(lienzo, `TRAMO ${this.tramo}`, 160, 4, COL.AMARILLO);
    dibujarTextoCentrado(lienzo, `${this.bajasTramo}/${BAJAS_POR_TRAMO}`, 160, 14, COL.MENTA);

    if (this.jugadores[1]) {
      const j2 = this.jugadores[1];
      dibujarTexto(lienzo, `J2 ${String(j2.puntaje).padStart(5, '0')}`, 236, 4, COL.MENTA);
      for (let i = 0; i < j2.corazones; i++) {
        lienzo.sprite(SPR_CORAZON, 236 + i * 9, 14, COL.ROJO, COL.TIZA, COL.NOCHE);
      }
    }

    // Letreros de estado
    if (this.fase === 'preparados') {
      lienzo.rect(86, 102, 148, 32, COL.NOCHE);
      lienzo.rectBorde(86, 102, 148, 32, COL.AMARILLO);
      dibujarTextoCentrado(lienzo, 'PREPARADOS', 160, 114, COL.TIZA, 1);
    } else if (this.fase === 'desplazando') {
      dibujarTextoCentrado(lienzo, 'SIGUE >', 260, 52, COL.AMARILLO, 2, COL.NOCHE);
    } else if (this.fase === 'pausa') {
      lienzo.rect(96, 102, 128, 32, COL.NOCHE);
      lienzo.rectBorde(96, 102, 128, 32, COL.TIZA);
      dibujarTextoCentrado(lienzo, 'PAUSA', 160, 114, COL.TIZA, 1);
    }

    lienzo.fijarDesplazamiento(0, 0);
  }
}
