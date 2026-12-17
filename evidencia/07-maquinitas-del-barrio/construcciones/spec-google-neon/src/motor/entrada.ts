import type { BotonLogico } from '../nucleo/tipos';

export const BOTONES_LOGICOS: readonly BotonLogico[] = [
  'arriba',
  'abajo',
  'izquierda',
  'derecha',
  'A',
  'B',
  'START',
] as const;

export interface EstadoJugadorEntrada {
  arriba: boolean;
  abajo: boolean;
  izquierda: boolean;
  derecha: boolean;
  A: boolean;
  B: boolean;
  START: boolean;
  recienPulsado: Record<BotonLogico, boolean>;
  recienSoltado: Record<BotonLogico, boolean>;
}

export type ModoMapeoEntrada = '1J' | '2J_SIMULTANEO' | '2J_TURNOS';

interface EstadoBotonLatch {
  fisico: boolean;
  retenidoUnTick: boolean;
  flancoSubida: boolean;
}

function crearMapaLatch(): Record<BotonLogico, EstadoBotonLatch> {
  return {
    arriba: { fisico: false, retenidoUnTick: false, flancoSubida: false },
    abajo: { fisico: false, retenidoUnTick: false, flancoSubida: false },
    izquierda: { fisico: false, retenidoUnTick: false, flancoSubida: false },
    derecha: { fisico: false, retenidoUnTick: false, flancoSubida: false },
    A: { fisico: false, retenidoUnTick: false, flancoSubida: false },
    B: { fisico: false, retenidoUnTick: false, flancoSubida: false },
    START: { fisico: false, retenidoUnTick: false, flancoSubida: false },
  };
}

function crearMapaBool(): Record<BotonLogico, boolean> {
  return {
    arriba: false,
    abajo: false,
    izquierda: false,
    derecha: false,
    A: false,
    B: false,
    START: false,
  };
}

export class GestorEntrada {
  private readonly apiBotones: Record<1 | 2, Record<BotonLogico, EstadoBotonLatch>> = {
    1: crearMapaLatch(),
    2: crearMapaLatch(),
  };
  private readonly tactilBotones: Record<BotonLogico, EstadoBotonLatch> = crearMapaLatch();
  private readonly teclasActivas = new Set<string>();
  private readonly teclasRetenidas = new Set<string>();
  private readonly teclasFlanco = new Set<string>();

  private readonly previo: Record<1 | 2, Record<BotonLogico, boolean>> = {
    1: crearMapaBool(),
    2: crearMapaBool(),
  };

  private estadoTick: Record<1 | 2, EstadoJugadorEntrada> = {
    1: this.crearEstadoVacio(),
    2: this.crearEstadoVacio(),
  };

  private _hayTeclado = false;
  private _arrastreActivo = false;
  private _arrastreX: number | null = null;

  private crearEstadoVacio(): EstadoJugadorEntrada {
    return {
      arriba: false,
      abajo: false,
      izquierda: false,
      derecha: false,
      A: false,
      B: false,
      START: false,
      recienPulsado: crearMapaBool(),
      recienSoltado: crearMapaBool(),
    };
  }

  hayTeclado(): boolean {
    return this._hayTeclado;
  }

  esPantallaTactil(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(pointer: coarse)').matches;
  }

  arrastreX(): number | null {
    return this._arrastreActivo ? this._arrastreX : null;
  }

  fijarArrastre(activo: boolean, xLogica: number | null): void {
    this._arrastreActivo = activo;
    this._arrastreX = activo && xLogica !== null ? Math.max(0, Math.min(320, xLogica)) : null;
  }

  inyectarBoton(jugador: 1 | 2, boton: BotonLogico, presionado: boolean): void {
    const slot = this.apiBotones[jugador][boton];
    if (presionado) {
      if (!slot.fisico) {
        slot.flancoSubida = true;
      }
      slot.fisico = true;
      slot.retenidoUnTick = true;
    } else {
      slot.fisico = false;
    }
  }

  fijarBotonTactil(boton: BotonLogico, presionado: boolean): void {
    const slot = this.tactilBotones[boton];
    if (presionado) {
      if (!slot.fisico) {
        slot.flancoSubida = true;
      }
      slot.fisico = true;
      slot.retenidoUnTick = true;
    } else {
      slot.fisico = false;
    }
  }

  manejarKeyDown(code: string): void {
    this._hayTeclado = true;
    if (!this.teclasActivas.has(code)) {
      this.teclasFlanco.add(code);
    }
    this.teclasActivas.add(code);
    this.teclasRetenidas.add(code);
  }

  manejarKeyUp(code: string): void {
    this.teclasActivas.delete(code);
  }

  liberarTodo(): void {
    this.teclasActivas.clear();
    this.teclasRetenidas.clear();
    this.teclasFlanco.clear();
    this._arrastreActivo = false;
    this._arrastreX = null;
    for (const j of [1, 2] as const) {
      for (const b of BOTONES_LOGICOS) {
        this.apiBotones[j][b].fisico = false;
        this.apiBotones[j][b].retenidoUnTick = false;
        this.apiBotones[j][b].flancoSubida = false;
      }
    }
    for (const b of BOTONES_LOGICOS) {
      this.tactilBotones[b].fisico = false;
      this.tactilBotones[b].retenidoUnTick = false;
      this.tactilBotones[b].flancoSubida = false;
    }
  }

  private teclaActiva(codes: readonly string[]): boolean {
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (this.teclasActivas.has(c) || this.teclasRetenidas.has(c)) return true;
    }
    return false;
  }

  private teclaFlanco(codes: readonly string[]): boolean {
    for (let i = 0; i < codes.length; i++) {
      if (this.teclasFlanco.has(codes[i])) return true;
    }
    return false;
  }

  prepararTick(modo: ModoMapeoEntrada, turno: 1 | 2): void {
    const mapJ1: Record<BotonLogico, readonly string[]> =
      modo === '1J'
        ? {
            arriba: ['KeyW', 'ArrowUp'],
            abajo: ['KeyS', 'ArrowDown'],
            izquierda: ['KeyA', 'ArrowLeft'],
            derecha: ['KeyD', 'ArrowRight'],
            A: ['KeyF', 'KeyZ'],
            B: ['KeyG', 'KeyX'],
            START: ['Enter'],
          }
        : {
            arriba: ['KeyW'],
            abajo: ['KeyS'],
            izquierda: ['KeyA'],
            derecha: ['KeyD'],
            A: ['KeyF'],
            B: ['KeyG'],
            START: ['Enter'],
          };

    const mapJ2: Record<BotonLogico, readonly string[]> =
      modo === '1J'
        ? {
            arriba: [],
            abajo: [],
            izquierda: [],
            derecha: [],
            A: [],
            B: [],
            START: [],
          }
        : {
            arriba: ['ArrowUp'],
            abajo: ['ArrowDown'],
            izquierda: ['ArrowLeft'],
            derecha: ['ArrowRight'],
            A: ['KeyK'],
            B: ['KeyL'],
            START: ['Enter'],
          };

    for (const j of [1, 2] as const) {
      const est = this.estadoTick[j];
      const mapTeclas = j === 1 ? mapJ1 : mapJ2;
      const tactilAplica =
        modo === '2J_TURNOS' ? j === turno : j === 1;
      const tecladoBloqueadoPorTurno =
        modo === '2J_TURNOS' && j !== turno;

      for (const b of BOTONES_LOGICOS) {
        const api = this.apiBotones[j][b];
        const tac = this.tactilBotones[b];

        const apiActivo = !tecladoBloqueadoPorTurno && (api.fisico || api.retenidoUnTick);
        const tacActivo = tactilAplica && (tac.fisico || tac.retenidoUnTick);
        const keyActivo =
          (!tecladoBloqueadoPorTurno || b === 'START') && this.teclaActiva(mapTeclas[b]);

        const activo = apiActivo || tacActivo || keyActivo;
        const prev = this.previo[j][b];

        const flanco =
          (!tecladoBloqueadoPorTurno && api.flancoSubida) ||
          (tactilAplica && tac.flancoSubida) ||
          ((!tecladoBloqueadoPorTurno || b === 'START') && this.teclaFlanco(mapTeclas[b]));

        est[b] = activo;
        est.recienPulsado[b] = flanco || (activo && !prev);
        est.recienSoltado[b] = !activo && prev;
      }
    }
  }

  finalizarTick(): void {
    for (const j of [1, 2] as const) {
      for (const b of BOTONES_LOGICOS) {
        this.previo[j][b] = this.estadoTick[j][b];
        this.apiBotones[j][b].retenidoUnTick = false;
        this.apiBotones[j][b].flancoSubida = false;
      }
    }
    for (const b of BOTONES_LOGICOS) {
      this.tactilBotones[b].retenidoUnTick = false;
      this.tactilBotones[b].flancoSubida = false;
    }
    this.teclasRetenidas.clear();
    this.teclasFlanco.clear();
  }

  jugador(n: 1 | 2): EstadoJugadorEntrada {
    return this.estadoTick[n];
  }

  cualquierBotonPulsado(): boolean {
    for (const j of [1, 2] as const) {
      const est = this.estadoTick[j];
      for (const b of BOTONES_LOGICOS) {
        if (est.recienPulsado[b]) return true;
      }
    }
    return false;
  }
}
