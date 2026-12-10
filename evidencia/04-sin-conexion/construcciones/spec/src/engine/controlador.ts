import {
  copiaPublica, leerRecord, nuevaPartida, nuevo, parsearSemilla, paso,
  type Entrada, type Estado, type EstadoMotor,
} from './runner.ts';

export const CLAVE_RECORD = 'sin-conexion:record';
const ESPERA_FIN_MS = 400;
const DELTA_MAX_MS = 250;

export interface Juego {
  estado(): Estado;
  paso(ms: number, entrada?: Entrada): void;
  tecla(nombre: string): void;
}

export class Controlador {
  private e: EstadoMotor;
  private saltoPendiente = false;
  private finEn = 0;
  agachaTeclado = false;
  agachaToque = false;
  readonly manual: boolean;

  constructor(busqueda: string) {
    const q = new URLSearchParams(busqueda);
    this.manual = q.get('manual') === '1';
    const semilla = parsearSemilla(q.get('seed'), Date.now());
    let guardado: string | null = null;
    try { guardado = localStorage.getItem(CLAVE_RECORD); } catch { /* sin almacenamiento */ }
    this.e = nuevo(semilla, leerRecord(guardado));
  }

  estado(): Estado { return copiaPublica(this.e); }

  get fase() { return this.e.fase; }
  get estadoMotor(): Readonly<EstadoMotor> { return this.e; }

  private aplicar(siguiente: EstadoMotor) {
    const previo = this.e;
    this.e = siguiente;
    if (previo.fase !== 'fin' && siguiente.fase === 'fin') {
      this.finEn = performance.now();
      this.saltoPendiente = false;
      try { localStorage.setItem(CLAVE_RECORD, String(siguiente.record)); } catch { /* sin almacenamiento */ }
    }
  }

  paso(ms: number, entrada?: Entrada) {
    if (this.e.fase !== 'jugando' || !(ms > 0)) return;
    const saltar = !!entrada?.saltar || this.saltoPendiente;
    const agachar = entrada?.agachar ?? (this.agachaTeclado || this.agachaToque);
    this.saltoPendiente = false;
    this.aplicar(paso(this.e, ms, { saltar, agachar }));
  }

  // Delta real del bucle: el motor lo parte en subpasos de 16 ms.
  avanzar(ms: number) {
    this.paso(Math.min(ms, DELTA_MAX_MS));
  }

  saltar() {
    switch (this.e.fase) {
      case 'inicio':
      case 'pausa':
        this.saltoPendiente = false;
        this.e = { ...this.e, fase: 'jugando' };
        break;
      case 'jugando':
        this.saltoPendiente = true;
        break;
      case 'fin':
        if (performance.now() - this.finEn >= ESPERA_FIN_MS) this.nuevaPartida();
        break;
    }
  }

  pausa() {
    if (this.e.fase === 'jugando') {
      this.saltoPendiente = false;
      this.e = { ...this.e, fase: 'pausa' };
    } else if (this.e.fase === 'pausa') {
      this.e = { ...this.e, fase: 'jugando' };
    }
  }

  pausarPorFoco() {
    this.agachaTeclado = false;
    this.agachaToque = false;
    if (this.e.fase === 'jugando') this.pausa();
  }

  nuevaPartida() {
    this.saltoPendiente = false;
    this.e = nuevaPartida(this.e);
  }

  tecla(nombre: string) {
    if (nombre === 'saltar') this.saltar();
    else if (nombre === 'pausa') this.pausa();
  }

  api(): Juego {
    return this.manual
      ? {
          estado: () => this.estado(),
          paso: (ms, entrada) => this.paso(ms, entrada),
          tecla: (n) => this.tecla(n),
        }
      : { estado: () => this.estado(), paso: () => {}, tecla: () => {} };
  }
}
