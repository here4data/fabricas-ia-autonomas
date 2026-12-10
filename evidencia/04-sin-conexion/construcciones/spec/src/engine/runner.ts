import { siguiente } from './random.ts';

export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo { tipo: TipoObstaculo; x: number; ancho: number; alto: number; base: number }
export interface Estado {
  fase: Fase; semilla: number; t: number;
  distancia: number; puntaje: number; record: number; velocidad: number;
  y: number; vy: number; agachado: boolean;
  obstaculos: Obstaculo[];
}
export interface Entrada { saltar?: boolean; agachar?: boolean }

// Estado interno del motor: Estado público más la cola de aparición y el PRNG.
export interface EstadoMotor extends Estado { proximaX: number; rng: number }

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
export const ALTO_PIE = 60;
export const ALTO_AGACHADO = 30;
const SUBPASO_MAX = 16;
const HORIZONTE = 1100;

export function nuevo(semilla: number, record: number): EstadoMotor {
  return {
    fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record,
    velocidad: 300, y: 0, vy: 0, agachado: false, obstaculos: [],
    proximaX: 700, rng: semilla >>> 0,
  };
}

export function nuevaPartida(e: Estado): EstadoMotor {
  return { ...nuevo(e.semilla, e.record), fase: 'jugando' };
}

export function hayChoque(e: Estado): boolean {
  const h = e.agachado ? ALTO_AGACHADO : ALTO_PIE;
  const x0 = JUGADOR_X;
  const x1 = JUGADOR_X + JUGADOR_ANCHO;
  for (const o of e.obstaculos) {
    if (x0 < o.x + o.ancho && o.x < x1 && e.y < o.base + o.alto && o.base < e.y + h) return true;
  }
  return false;
}

function subpaso(e: EstadoMotor, dt: number, saltar: boolean, agachar: boolean): EstadoMotor {
  let { y, vy, t, distancia, proximaX, rng } = e;

  const agachado = agachar && y === 0;
  if (saltar && y === 0 && !agachado) vy = 900;

  if (y > 0 || vy > 0) {
    vy -= 2700 * dt;
    y += vy * dt;
    if (y <= 0) { y = 0; vy = 0; }
  }

  t += dt * 1000;
  const velocidad = Math.min(900, 300 + 12 * (t / 1000));

  distancia += velocidad * dt;
  proximaX -= velocidad * dt;
  const obstaculos: Obstaculo[] = [];
  for (const o of e.obstaculos) {
    const x = o.x - velocidad * dt;
    if (!(x + o.ancho < 0)) obstaculos.push({ ...o, x });
  }
  const puntaje = Math.floor(distancia / 25);

  while (proximaX <= HORIZONTE) {
    const s0 = siguiente(rng);
    const s1 = siguiente(s0.a);
    const s2 = siguiente(s1.a);
    rng = s2.a;
    if (puntaje >= 100 && s0.valor < 0.3) {
      obstaculos.push({ tipo: 'aire', x: proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      const k = Math.floor(s2.valor * 3);
      obstaculos.push({ tipo: 'suelo', x: proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    }
    proximaX += velocidad * (0.9 + 0.7 * s1.valor);
  }

  const sig: EstadoMotor = {
    ...e, t, distancia, puntaje, velocidad, y, vy, agachado, obstaculos, proximaX, rng,
  };
  if (hayChoque(sig)) {
    sig.fase = 'fin';
    sig.record = Math.max(sig.record, puntaje);
  }
  return sig;
}

export function paso(e: EstadoMotor, ms: number, entrada: Entrada = {}): EstadoMotor {
  if (e.fase !== 'jugando') return e;
  let actual = e;
  let resto = ms;
  let primero = true;
  while (resto > 0 && actual.fase === 'jugando') {
    const d = Math.min(SUBPASO_MAX, resto);
    actual = subpaso(actual, d / 1000, primero && !!entrada.saltar, !!entrada.agachar);
    resto -= d;
    primero = false;
  }
  return actual;
}

export function parsearSemilla(valor: string | null, ahora: number): number {
  const n = valor === null ? NaN : parseInt(valor, 10);
  return Number.isInteger(n) && n >= 0 ? n : ahora % 2147483647;
}

export function leerRecord(valor: string | null): number {
  if (valor === null || !/^\d+$/.test(valor)) return 0;
  const n = Number(valor);
  return Number.isSafeInteger(n) ? n : 0;
}

export function copiaPublica(e: EstadoMotor): Estado {
  return {
    fase: e.fase, semilla: e.semilla, t: e.t, distancia: e.distancia, puntaje: e.puntaje,
    record: e.record, velocidad: e.velocidad, y: e.y, vy: e.vy, agachado: e.agachado,
    obstaculos: e.obstaculos.map((o) => ({ tipo: o.tipo, x: o.x, ancho: o.ancho, alto: o.alto, base: o.base })),
  };
}
