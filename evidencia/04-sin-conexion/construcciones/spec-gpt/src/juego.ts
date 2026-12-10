import { nuevo, paso, type Entrada, type Estado } from './engine/runner.ts';

const CLAVE_RECORD = 'sin-conexion:record';

export function elegirSemilla(valor: string | null, ahora = Date.now()): number {
  const semilla = Number.parseInt(valor ?? '', 10);
  return Number.isInteger(semilla) && semilla >= 0 ? semilla : ahora % 2147483647;
}

export function leerRecord(): number {
  let valor: string | null;
  try {
    valor = localStorage.getItem(CLAVE_RECORD);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    console.warn('No se pudo leer el récord.', error);
    return 0;
  }
  if (valor === null || !/^\d+$/.test(valor)) return 0;
  const record = Number(valor);
  return Number.isInteger(record) ? record : 0;
}

export function guardarRecord(record: number): void {
  try {
    localStorage.setItem(CLAVE_RECORD, BigInt(record).toString());
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    console.warn('No se pudo guardar el récord.', error);
  }
}

export interface JuegoObservable {
  estado(): Estado;
  paso(ms: number, entrada?: Entrada): void;
  tecla(nombre: string): void;
}

declare global {
  interface Window { __juego: JuegoObservable }
}

export function crearJuego(semilla: number, record: number, reloj: () => number, guardar: (record: number) => void) {
  let actual: Estado = nuevo(semilla, record);
  let saltoPendiente = false;
  let choque = 0;

  function iniciar() {
    actual = { ...nuevo(semilla, actual.record), fase: 'jugando' };
    saltoPendiente = false;
    choque = 0;
  }

  function pausar() {
    if (actual.fase === 'jugando') {
      actual = { ...actual, fase: 'pausa' };
      saltoPendiente = false;
    }
  }

  return {
    get actual() { return actual; },
    estado(): Estado {
      const { fase, semilla, t, distancia, puntaje, record, velocidad, y, vy, agachado, obstaculos } = actual;
      return { fase, semilla, t, distancia, puntaje, record, velocidad, y, vy, agachado,
        obstaculos: obstaculos.map(o => ({ ...o })) };
    },
    avanzar(ms: number, entrada: Entrada = {}) {
      if (actual.fase !== 'jugando' || !Number.isFinite(ms) || ms <= 0) return;
      actual = paso(actual, ms, { saltar: entrada.saltar || saltoPendiente, agachar: entrada.agachar });
      saltoPendiente = false;
      if (actual.fase === 'fin') {
        choque = reloj();
        guardar(actual.record);
      }
    },
    pausar,
    tecla(nombre: string) {
      if (actual.fase === 'pausa' && (nombre === 'saltar' || nombre === 'pausa')) {
        actual = { ...actual, fase: 'jugando' };
      } else if (nombre === 'pausa') {
        pausar();
      } else if (nombre === 'saltar') {
        if (actual.fase === 'jugando') saltoPendiente = true;
        else if (actual.fase === 'inicio' || reloj() - choque >= 400) iniciar();
      }
    },
    nuevaPartida() {
      if (actual.fase === 'fin') iniciar();
    },
  };
}
