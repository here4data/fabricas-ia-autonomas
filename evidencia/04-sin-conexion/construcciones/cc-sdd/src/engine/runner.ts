// Motor puro de PRD §4: sin DOM, React, reloj ni Math.random.
import { siguienteAleatorio } from './random.ts';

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
export interface EstadoMotor extends Estado { proximaX: number; prng: number }

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
const SUBPASO_MS = 16;

export function nuevo(semilla: number, record: number): EstadoMotor {
  return {
    fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record, velocidad: 300,
    y: 0, vy: 0, agachado: false, obstaculos: [], proximaX: 700, prng: semilla >>> 0,
  };
}

export function aEstadoPublico(e: Estado): Estado {
  return {
    fase: e.fase, semilla: e.semilla, t: e.t, distancia: e.distancia, puntaje: e.puntaje,
    record: e.record, velocidad: e.velocidad, y: e.y, vy: e.vy, agachado: e.agachado,
    obstaculos: e.obstaculos.map((o) => ({ tipo: o.tipo, x: o.x, ancho: o.ancho, alto: o.alto, base: o.base })),
  };
}

function solapa(a0: number, a1: number, b0: number, b1: number): boolean {
  return a0 < b1 && b0 < a1;
}

export function colisiona(e: Estado): boolean {
  const h = e.agachado ? 30 : 60;
  return e.obstaculos.some(
    (o) =>
      solapa(JUGADOR_X, JUGADOR_X + JUGADOR_ANCHO, o.x, o.x + o.ancho) &&
      solapa(e.y, e.y + h, o.base, o.base + o.alto),
  );
}

function subpaso(e: EstadoMotor, dt: number, saltar: boolean, agachar: boolean): void {
  // 1. Entrada
  e.agachado = agachar && e.y === 0;
  if (saltar && e.y === 0 && !e.agachado) e.vy = 900;
  // 2. Vertical
  if (e.y > 0 || e.vy > 0) {
    e.vy -= 2700 * dt;
    e.y += e.vy * dt;
    if (e.y <= 0) { e.y = 0; e.vy = 0; }
  }
  // 3. Velocidad
  e.t += dt * 1000;
  e.velocidad = Math.min(900, 300 + 12 * (e.t / 1000));
  // 4. Avance
  const dx = e.velocidad * dt;
  e.distancia += dx;
  for (const o of e.obstaculos) o.x -= dx;
  e.proximaX -= dx;
  e.obstaculos = e.obstaculos.filter((o) => o.x + o.ancho >= 0);
  e.puntaje = Math.floor(e.distancia / 25);
  // 5. Aparición
  while (e.proximaX <= 1100) {
    const [r0, a0] = siguienteAleatorio(e.prng);
    const [r1, a1] = siguienteAleatorio(a0);
    const [r2, a2] = siguienteAleatorio(a1);
    e.prng = a2;
    if (e.puntaje >= 100 && r0 < 0.3) {
      e.obstaculos.push({ tipo: 'aire', x: e.proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      const k = Math.floor(r2 * 3);
      e.obstaculos.push({ tipo: 'suelo', x: e.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    }
    e.proximaX += e.velocidad * (0.9 + 0.7 * r1);
  }
  // 6. Colisión
  if (colisiona(e)) {
    e.fase = 'fin';
    e.record = Math.max(e.record, e.puntaje);
  }
}

/** Avanza `ms` en subpasos de ≤16 ms. No muta `e`. */
export function paso(e: EstadoMotor, ms: number, entrada: Entrada): EstadoMotor {
  if (e.fase !== 'jugando') return e;
  const s: EstadoMotor = { ...e, obstaculos: e.obstaculos.map((o) => ({ ...o })) };
  let resto = ms;
  let primero = true;
  while (resto > 0 && s.fase === 'jugando') {
    const d = Math.min(SUBPASO_MS, resto);
    subpaso(s, d / 1000, primero && !!entrada.saltar, !!entrada.agachar);
    primero = false;
    resto -= d;
  }
  return s;
}
