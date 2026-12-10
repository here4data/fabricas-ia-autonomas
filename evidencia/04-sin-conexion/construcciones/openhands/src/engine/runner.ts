import { mulberry32 } from './random';

export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo { tipo: TipoObstaculo; x: number; ancho: number; alto: number; base: number }
export interface Estado {
  fase: Fase; semilla: number; t: number;            // ms jugados (no cuenta pausa ni inicio)
  distancia: number; puntaje: number; record: number; velocidad: number;
  y: number; vy: number; agachado: boolean;          // y = altura de los pies sobre el suelo (0 = en el suelo)
  obstaculos: Obstaculo[];                           // ordenados por x, solo los que no salieron por la izquierda
}
export interface Entrada { saltar?: boolean; agachar?: boolean }

/** Estado interno del motor: los campos públicos más `proximaX` y el estado del PRNG. */
export interface EstadoMotor extends Estado { proximaX: number; rng: number }

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
export const ALTO_DE_PIE = 60;
export const ALTO_AGACHADO = 30;
const HORIZONTE = 1100;
const SUBPASO_MAX_MS = 16;

export function nuevo(semilla: number, record: number): Estado {
  const e: EstadoMotor = {
    fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record, velocidad: 300,
    y: 0, vy: 0, agachado: false, obstaculos: [],
    proximaX: 700, rng: semilla >>> 0,
  };
  return e;
}

export function copiar(e: Estado): EstadoMotor {
  const m = e as EstadoMotor;
  return { ...m, obstaculos: m.obstaculos.map((o) => ({ ...o })) };
}

function choca(e: Estado): boolean {
  const h = e.agachado ? ALTO_AGACHADO : ALTO_DE_PIE;
  const px1 = JUGADOR_X, px2 = JUGADOR_X + JUGADOR_ANCHO;
  const py1 = e.y, py2 = e.y + h;
  for (const o of e.obstaculos) {
    if (px1 < o.x + o.ancho && o.x < px2 && py1 < o.base + o.alto && o.base < py2) return true;
  }
  return false;
}

function subpaso(s: EstadoMotor, dt: number, saltar: boolean, agachar: boolean): void {
  // 1. Entrada
  s.agachado = agachar && s.y === 0;
  if (saltar && s.y === 0 && !s.agachado) s.vy = 900;
  // 2. Vertical
  if (s.y > 0 || s.vy > 0) {
    s.vy -= 2700 * dt;
    s.y += s.vy * dt;
    if (s.y <= 0) { s.y = 0; s.vy = 0; }
  }
  // 3. Velocidad
  s.t += dt * 1000;
  s.velocidad = Math.min(900, 300 + 12 * (s.t / 1000));
  // 4. Avance
  const dx = s.velocidad * dt;
  s.distancia += dx;
  for (const o of s.obstaculos) o.x -= dx;
  s.proximaX -= dx;
  s.obstaculos = s.obstaculos.filter((o) => o.x + o.ancho >= 0);
  s.puntaje = Math.floor(s.distancia / 25);
  // 5. Aparición
  while (s.proximaX <= HORIZONTE) {
    let r0: number, r1: number, r2: number;
    [s.rng, r0] = mulberry32(s.rng);
    [s.rng, r1] = mulberry32(s.rng);
    [s.rng, r2] = mulberry32(s.rng);
    if (s.puntaje >= 100 && r0 < 0.3) {
      s.obstaculos.push({ tipo: 'aire', x: s.proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      const k = Math.floor(r2 * 3);
      s.obstaculos.push({ tipo: 'suelo', x: s.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    }
    s.proximaX += s.velocidad * (0.9 + 0.7 * r1);
  }
  // 6. Colisión
  if (choca(s)) {
    s.fase = 'fin';
    s.record = Math.max(s.record, s.puntaje);
  }
}

/** Avanza `ms` en subpasos de a lo sumo 16 ms. Con fase distinta de `jugando` devuelve el mismo estado. */
export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  if (e.fase !== 'jugando') return e;
  const s = copiar(e);
  let resto = ms;
  let primero = true;
  while (resto > 0 && s.fase === 'jugando') {
    const d = Math.min(SUBPASO_MAX_MS, resto);
    resto -= d;
    subpaso(s, d / 1000, primero && !!entrada.saltar, !!entrada.agachar);
    primero = false;
  }
  return s;
}

/** Nueva partida: equivale a `nuevo(semilla, record)` con `fase = 'jugando'`. */
export function partidaNueva(semilla: number, record: number): Estado {
  return { ...nuevo(semilla, record), fase: 'jugando' };
}

/** Semilla desde `?seed=` (PRD §4.6). */
export function leerSemilla(search: string): number {
  const v = new URLSearchParams(search).get('seed');
  if (v !== null) {
    const n = parseInt(v, 10);
    if (Number.isInteger(n) && n >= 0) return n;
  }
  return Date.now() % 2147483647;
}
