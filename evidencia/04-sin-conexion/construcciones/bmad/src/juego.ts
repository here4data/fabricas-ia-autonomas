import { copiar, nuevo, paso as pasoMotor, type Entrada, type Estado } from './engine/runner';

export const CLAVE_RECORD = 'sin-conexion:record';
const ESPERA_FIN_MS = 400;

export function leerRecord(): number {
  try {
    const v = localStorage.getItem(CLAVE_RECORD);
    return v !== null && /^\d+$/.test(v) ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

function guardarRecord(r: number): void {
  try {
    localStorage.setItem(CLAVE_RECORD, String(r));
  } catch {
    /* sin almacenamiento disponible */
  }
}

export function leerSemilla(search: string): number {
  const bruto = new URLSearchParams(search).get('seed');
  const n = bruto === null ? NaN : parseInt(bruto, 10);
  return Number.isInteger(n) && n >= 0 ? n : Date.now() % 2147483647;
}

export class Juego {
  estado: Estado;
  private saltoPendiente = false;
  private agachaTeclado = new Set<string>();
  agachaTactil = false;
  private finEn = 0;

  constructor(semilla: number, record: number, readonly manual: boolean) {
    this.estado = nuevo(semilla, record);
  }

  private fijarFase(fase: Estado['fase']): void {
    this.estado = { ...this.estado, fase };
  }

  // Saltar o transición por pulsación; la pulsación que cambia de fase se consume.
  pulsarSaltar(): void {
    switch (this.estado.fase) {
      case 'inicio':
      case 'pausa':
        this.saltoPendiente = false;
        this.fijarFase('jugando');
        break;
      case 'fin':
        if (performance.now() - this.finEn >= ESPERA_FIN_MS) this.nuevaPartida();
        break;
      case 'jugando':
        this.saltoPendiente = true;
        break;
    }
  }

  nuevaPartida(): void {
    this.estado = { ...nuevo(this.estado.semilla, this.estado.record), fase: 'jugando' };
    this.saltoPendiente = false;
  }

  pausar(): void {
    if (this.estado.fase === 'jugando') {
      this.saltoPendiente = false;
      this.fijarFase('pausa');
    }
  }

  alternarPausa(): void {
    if (this.estado.fase === 'jugando') this.pausar();
    else if (this.estado.fase === 'pausa') this.fijarFase('jugando');
  }

  tecla(nombre: string): void {
    if (nombre === 'saltar') this.pulsarSaltar();
    else if (nombre === 'pausa') this.alternarPausa();
  }

  agachar(origen: string, activo: boolean): void {
    if (activo) this.agachaTeclado.add(origen);
    else this.agachaTeclado.delete(origen);
  }

  private agachaAhora(): boolean {
    return this.agachaTeclado.size > 0 || this.agachaTactil;
  }

  avanzar(ms: number, entrada?: Entrada): void {
    const antes = this.estado.fase;
    const saltar = !!entrada?.saltar || this.saltoPendiente;
    this.saltoPendiente = false;
    this.estado = pasoMotor(this.estado, ms, { saltar, agachar: !!entrada?.agachar || this.agachaAhora() });
    if (antes === 'jugando' && this.estado.fase === 'fin') {
      this.finEn = performance.now();
      guardarRecord(this.estado.record);
    }
  }

  copiaEstado(): Estado {
    return copiar(this.estado);
  }
}

declare global {
  interface Window {
    __juego?: {
      estado(): Estado;
      paso(ms: number, entrada?: Entrada): void;
      tecla(nombre: string): void;
    };
  }
}
