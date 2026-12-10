import { siguiente } from './random.ts';

export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo { tipo: TipoObstaculo; x: number; ancho: number; alto: number; base: number }
export interface Estado {
  fase: Fase; semilla: number; t: number; // ms jugados (no cuenta pausa ni inicio)
  distancia: number; puntaje: number; record: number; velocidad: number;
  y: number; vy: number; agachado: boolean; // y = altura de los pies sobre el suelo
  obstaculos: Obstaculo[];
}
export interface Entrada { saltar?: boolean; agachar?: boolean }

/** Estado interno del motor: el público más `proximaX` y el estado del PRNG. */
export interface EstadoMotor extends Estado { proximaX: number; rng: number }

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
export const HORIZONTE = 1100;

export function nuevo(semilla: number, record: number): Estado {
  const e: EstadoMotor = {
    fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record, velocidad: 300,
    y: 0, vy: 0, agachado: false, obstaculos: [],
    proximaX: 700, rng: semilla >>> 0,
  };
  return e;
}

function copiar(e: Estado): EstadoMotor {
  const m = e as Partial<EstadoMotor>;
  return {
    ...e,
    obstaculos: e.obstaculos.map((o) => ({ ...o })),
    proximaX: m.proximaX ?? 700,
    rng: m.rng ?? (e.semilla >>> 0),
  };
}

function subpaso(s: EstadoMotor, dt: number, entrada: Entrada, primero: boolean): void {
  // 1. Entrada
  s.agachado = !!entrada.agachar && s.y === 0;
  if (primero && entrada.saltar && s.y === 0 && !s.agachado) s.vy = 900;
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
  const d = s.velocidad * dt;
  s.distancia += d;
  for (const o of s.obstaculos) o.x -= d;
  s.proximaX -= d;
  s.obstaculos = s.obstaculos.filter((o) => !(o.x + o.ancho < 0));
  s.puntaje = Math.floor(s.distancia / 25);
  // 5. Aparición
  while (s.proximaX <= HORIZONTE) {
    const a0 = siguiente(s.rng);
    const a1 = siguiente(a0.a);
    const a2 = siguiente(a1.a);
    s.rng = a2.a;
    const r0 = a0.r, r1 = a1.r, r2 = a2.r;
    if (s.puntaje >= 100 && r0 < 0.3) {
      s.obstaculos.push({ tipo: 'aire', x: s.proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      const k = Math.floor(r2 * 3);
      s.obstaculos.push({ tipo: 'suelo', x: s.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    }
    s.proximaX += s.velocidad * (0.9 + 0.7 * r1);
  }
  // 6. Colisión
  const h = s.agachado ? 30 : 60;
  for (const o of s.obstaculos) {
    if (
      JUGADOR_X < o.x + o.ancho && o.x < JUGADOR_X + JUGADOR_ANCHO &&
      s.y < o.base + o.alto && o.base < s.y + h
    ) {
      s.fase = 'fin';
      s.record = Math.max(s.record, s.puntaje);
      return;
    }
  }
}

export function paso(e: Estado, ms: number, entrada: Entrada = {}): Estado {
  if (e.fase !== 'jugando' || !(ms > 0)) return e;
  const s = copiar(e);
  let resto = ms;
  let primero = true;
  while (resto > 0 && s.fase === 'jugando') {
    const dms = Math.min(16, resto);
    resto -= dms;
    subpaso(s, dms / 1000, entrada, primero);
    primero = false;
  }
  return s;
}

/** Copia plana del estado público (sin campos internos). */
export function copiaPublica(e: Estado): Estado {
  return {
    fase: e.fase, semilla: e.semilla, t: e.t, distancia: e.distancia, puntaje: e.puntaje,
    record: e.record, velocidad: e.velocidad, y: e.y, vy: e.vy, agachado: e.agachado,
    obstaculos: e.obstaculos.map((o) => ({ tipo: o.tipo, x: o.x, ancho: o.ancho, alto: o.alto, base: o.base })),
  };
}

/** Semilla desde la query: parseInt base 10; si no es entero ≥ 0, Date.now() % 2147483647. */
export function semillaDesdeQuery(valor: string | null): number {
  const n = valor === null ? NaN : parseInt(valor, 10);
  return Number.isInteger(n) && n >= 0 ? n : Date.now() % 2147483647;
}
