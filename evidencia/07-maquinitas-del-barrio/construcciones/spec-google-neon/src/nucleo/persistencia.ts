import type { IdCartucho, RecordsCartuchos } from './tipos';

export interface RegistroRetoOficial {
  codigo: string;
  puntaje: number;
}

const CLAVE_RETOS = 'maquinitas.v1.retos';
const CLAVE_MUTE = 'maquinitas.v1.mute';
const CLAVE_BEST: Record<IdCartucho, string> = {
  callebravo: 'maquinitas.v1.best.callebravo',
  acropop: 'maquinitas.v1.best.acropop',
  canicazo: 'maquinitas.v1.best.canicazo',
};

const MAX_RETOS_OFICIALES = 200;

export class PersistenciaConsola {
  private modo: 'local' | 'memoria' = 'local';
  private records: RecordsCartuchos = {
    callebravo: 0,
    acropop: 0,
    canicazo: 0,
  };
  private mute = false;
  private retos: RegistroRetoOficial[] = [];

  constructor() {
    this.cargarTodo();
  }

  private leerRaw(clave: string): string | null {
    try {
      return window.localStorage.getItem(clave);
    } catch {
      this.modo = 'memoria';
      return null;
    }
  }

  private escribirRaw(clave: string, valor: string): void {
    if (this.modo === 'memoria') return;
    try {
      window.localStorage.setItem(clave, valor);
    } catch {
      this.modo = 'memoria';
    }
  }

  private cargarEnteroSeguro(clave: string): number {
    const raw = this.leerRaw(clave);
    if (raw === null) return 0;
    if (!/^\d+$/.test(raw.trim())) return 0;
    const n = Number.parseInt(raw.trim(), 10);
    if (!Number.isSafeInteger(n) || n < 0) return 0;
    return n;
  }

  private cargarTodo(): void {
    // Prueba de disponibilidad de lectura/escritura
    try {
      const testKey = 'maquinitas.v1.mute';
      const prev = window.localStorage.getItem(testKey);
      window.localStorage.setItem(testKey, prev ?? '0');
      if (prev === null) {
        window.localStorage.removeItem(testKey);
      }
      this.modo = 'local';
    } catch {
      this.modo = 'memoria';
    }

    this.records = {
      callebravo: this.cargarEnteroSeguro(CLAVE_BEST.callebravo),
      acropop: this.cargarEnteroSeguro(CLAVE_BEST.acropop),
      canicazo: this.cargarEnteroSeguro(CLAVE_BEST.canicazo),
    };

    const muteRaw = this.leerRaw(CLAVE_MUTE);
    this.mute = muteRaw === '1';

    const retosRaw = this.leerRaw(CLAVE_RETOS);
    if (retosRaw) {
      try {
        const parsed: unknown = JSON.parse(retosRaw);
        if (Array.isArray(parsed)) {
          const validos: RegistroRetoOficial[] = [];
          for (const item of parsed) {
            if (
              item &&
              typeof item === 'object' &&
              typeof (item as RegistroRetoOficial).codigo === 'string' &&
              typeof (item as RegistroRetoOficial).puntaje === 'number' &&
              Number.isFinite((item as RegistroRetoOficial).puntaje) &&
              (item as RegistroRetoOficial).puntaje >= 0
            ) {
              validos.push({
                codigo: (item as RegistroRetoOficial).codigo,
                puntaje: Math.floor((item as RegistroRetoOficial).puntaje),
              });
            }
          }
          this.retos = validos.slice(-MAX_RETOS_OFICIALES);
        }
      } catch {
        this.retos = [];
      }
    }
  }

  almacenamiento(): 'local' | 'memoria' {
    return this.modo;
  }

  obtenerRecords(): RecordsCartuchos {
    return { ...this.records };
  }

  actualizarRecord(cartucho: IdCartucho, puntaje: number): boolean {
    const p = Math.max(0, Math.floor(puntaje));
    if (p > this.records[cartucho]) {
      this.records[cartucho] = p;
      this.escribirRaw(CLAVE_BEST[cartucho], String(p));
      return true;
    }
    return false;
  }

  obtenerMute(): boolean {
    return this.mute;
  }

  guardarMute(valor: boolean): void {
    this.mute = valor;
    this.escribirRaw(CLAVE_MUTE, valor ? '1' : '0');
  }

  buscarRetoOficial(codigo: string): RegistroRetoOficial | null {
    for (let i = 0; i < this.retos.length; i++) {
      if (this.retos[i].codigo === codigo) {
        return this.retos[i];
      }
    }
    return null;
  }

  registrarRetoSiOficial(codigo: string, puntaje: number): boolean {
    if (this.buscarRetoOficial(codigo) !== null) {
      return false;
    }
    const p = Math.max(0, Math.floor(puntaje));
    this.retos.push({ codigo, puntaje: p });
    while (this.retos.length > MAX_RETOS_OFICIALES) {
      this.retos.shift();
    }
    this.escribirRaw(CLAVE_RETOS, JSON.stringify(this.retos));
    return true;
  }
}
