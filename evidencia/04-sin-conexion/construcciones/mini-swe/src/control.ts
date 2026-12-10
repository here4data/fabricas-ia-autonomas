import { crearMotor, pasoMotor, reiniciar } from './engine/runner';
import type { Entrada, Estado, Fase, Motor } from './engine/runner';

const CLAVE = 'sin-conexion:record';
export const ESPERA_FIN_MS = 400;

export function leerRecord(): number {
  try {
    const v = localStorage.getItem(CLAVE);
    return v !== null && /^\d+$/.test(v) ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

function guardarRecord(n: number): void {
  try {
    localStorage.setItem(CLAVE, String(n));
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

export function leerSemilla(search: string): number {
  const s = new URLSearchParams(search).get('seed');
  if (s !== null) {
    const n = parseInt(s, 10);
    if (Number.isInteger(n) && n >= 0) return n;
  }
  return Date.now() % 2147483647;
}

/** Transiciones de §4.2 y entrada pendiente; toda la lógica vive aquí, no en la UI. */
export class Control {
  readonly motor: Motor;
  readonly manual: boolean;
  saltoPendiente = false;
  agacharTeclado = false;
  agacharToque = false;
  finAt = 0;

  constructor(semilla: number, manual: boolean) {
    this.motor = crearMotor(semilla, leerRecord());
    this.manual = manual;
  }

  get estado(): Estado {
    return this.motor.estado;
  }

  faseActual(): Fase {
    return this.motor.estado.fase;
  }

  accionSaltar(): void {
    const e = this.motor.estado;
    if (e.fase === 'inicio' || e.fase === 'pausa') {
      e.fase = 'jugando';
      this.saltoPendiente = false; // la pulsación se consume
    } else if (e.fase === 'jugando') {
      this.saltoPendiente = true;
    } else if (e.fase === 'fin') {
      if (performance.now() - this.finAt >= ESPERA_FIN_MS) this.nuevaPartida();
    }
  }

  accionPausa(): void {
    const e = this.motor.estado;
    if (e.fase === 'jugando') {
      e.fase = 'pausa';
      this.saltoPendiente = false;
    } else if (e.fase === 'pausa') {
      e.fase = 'jugando';
      this.saltoPendiente = false;
    }
  }

  perderFoco(): void {
    this.agacharTeclado = false;
    this.agacharToque = false;
    if (!this.manual && this.motor.estado.fase === 'jugando') {
      this.motor.estado.fase = 'pausa';
      this.saltoPendiente = false;
    }
  }

  nuevaPartida(): void {
    reiniciar(this.motor, this.motor.estado.record);
    this.saltoPendiente = false;
    this.finAt = 0;
  }

  avanzar(ms: number, entrada?: Entrada): void {
    if (this.motor.estado.fase !== 'jugando' || !(ms > 0)) return;
    const ent: Entrada = {
      saltar: !!entrada?.saltar || this.saltoPendiente,
      agachar: entrada?.agachar ?? (this.agacharTeclado || this.agacharToque),
    };
    this.saltoPendiente = false;
    pasoMotor(this.motor, ms, ent);
    const faseFinal = this.faseActual();
    if (faseFinal === 'fin') {
      this.finAt = performance.now();
      this.saltoPendiente = false;
      guardarRecord(this.motor.estado.record);
    }
  }
}
