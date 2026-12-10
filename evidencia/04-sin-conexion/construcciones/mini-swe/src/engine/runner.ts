import { mulberry32 } from './random';

export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo {
  tipo: TipoObstaculo;
  x: number;
  ancho: number;
  alto: number;
  base: number;
}
export interface Estado {
  fase: Fase;
  semilla: number;
  t: number;
  distancia: number;
  puntaje: number;
  record: number;
  velocidad: number;
  y: number;
  vy: number;
  agachado: boolean;
  obstaculos: Obstaculo[];
}
export interface Entrada {
  saltar?: boolean;
  agachar?: boolean;
}

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;

/** Estado interno del motor: PRNG y proximaX viven fuera del Estado público. */
export interface Motor {
  estado: Estado;
  proximaX: number;
  rng: () => number;
}

export function nuevo(semilla: number, record: number): Estado {
  return {
    fase: 'inicio',
    semilla,
    t: 0,
    distancia: 0,
    puntaje: 0,
    record,
    velocidad: 300,
    y: 0,
    vy: 0,
    agachado: false,
    obstaculos: [],
  };
}

export function crearMotor(semilla: number, record: number): Motor {
  return { estado: nuevo(semilla, record), proximaX: 700, rng: mulberry32(semilla) };
}

/** Nueva partida: equivale a nuevo(semilla, record) con fase 'jugando' y PRNG reiniciado. */
export function reiniciar(m: Motor, record: number): void {
  const semilla = m.estado.semilla;
  m.estado = { ...nuevo(semilla, record), fase: 'jugando' };
  m.proximaX = 700;
  m.rng = mulberry32(semilla);
}

export function copiarEstado(e: Estado): Estado {
  return { ...e, obstaculos: e.obstaculos.map((o) => ({ ...o })) };
}

function choca(e: Estado): boolean {
  const h = e.agachado ? 30 : 60;
  const x0 = JUGADOR_X;
  const x1 = JUGADOR_X + JUGADOR_ANCHO;
  const y0 = e.y;
  const y1 = e.y + h;
  for (const o of e.obstaculos) {
    if (x0 < o.x + o.ancho && o.x < x1 && y0 < o.base + o.alto && o.base < y1) return true;
  }
  return false;
}

function subpaso(m: Motor, dt: number, entrada: Entrada, saltar: boolean): void {
  const e = m.estado;
  // 1. Entrada
  e.agachado = !!entrada.agachar && e.y === 0;
  if (saltar && e.y === 0 && !e.agachado) e.vy = 900;
  // 2. Vertical
  if (e.y > 0 || e.vy > 0) {
    e.vy -= 2700 * dt;
    e.y += e.vy * dt;
    if (e.y <= 0) {
      e.y = 0;
      e.vy = 0;
    }
  }
  // 3. Velocidad
  e.t += dt * 1000;
  e.velocidad = Math.min(900, 300 + 12 * (e.t / 1000));
  // 4. Avance
  const d = e.velocidad * dt;
  e.distancia += d;
  for (const o of e.obstaculos) o.x -= d;
  m.proximaX -= d;
  e.obstaculos = e.obstaculos.filter((o) => o.x + o.ancho >= 0);
  e.puntaje = Math.floor(e.distancia / 25);
  // 5. Aparición
  while (m.proximaX <= 1100) {
    const r0 = m.rng();
    const r1 = m.rng();
    const r2 = m.rng();
    let o: Obstaculo;
    if (e.puntaje >= 100 && r0 < 0.3) {
      o = { tipo: 'aire', x: m.proximaX, ancho: 46, alto: 24, base: 38 };
    } else {
      const k = Math.floor(r2 * 3);
      o = { tipo: 'suelo', x: m.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 };
    }
    e.obstaculos.push(o);
    m.proximaX += e.velocidad * (0.9 + 0.7 * r1);
  }
  // 6. Colisión
  if (choca(e)) {
    e.fase = 'fin';
    e.record = Math.max(e.record, e.puntaje);
  }
}

/** Avanza el motor ms milisegundos en subpasos de como máximo 16 ms. Muta m.estado. */
export function pasoMotor(m: Motor, ms: number, entrada: Entrada = {}): void {
  let resto = ms;
  let primero = true;
  while (resto > 1e-9 && m.estado.fase === 'jugando') {
    const sub = Math.min(16, resto);
    subpaso(m, sub / 1000, entrada, primero && !!entrada.saltar);
    primero = false;
    resto -= sub;
  }
}

/** Versión pura de §4.1 sobre un Estado (el estado interno no pertenece al Estado público). */
export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  const m: Motor = { estado: copiarEstado(e), proximaX: 700, rng: mulberry32(e.semilla) };
  pasoMotor(m, ms, entrada);
  return m.estado;
}
