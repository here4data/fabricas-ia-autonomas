import { siguiente } from './random';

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

/** Estado público + estado interno del motor (proximaX y PRNG). */
export interface Interno extends Estado { proximaX: number; rng: number }

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;

export function nuevo(semilla: number, record: number): Interno {
  return {
    fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record, velocidad: 300,
    y: 0, vy: 0, agachado: false, obstaculos: [],
    proximaX: 700, rng: semilla >>> 0,
  };
}

function colisiona(s: Interno): boolean {
  const h = s.agachado ? 30 : 60;
  const x0 = JUGADOR_X, x1 = JUGADOR_X + JUGADOR_ANCHO;
  for (const o of s.obstaculos) {
    if (x0 < o.x + o.ancho && o.x < x1 && s.y < o.base + o.alto && o.base < s.y + h) return true;
  }
  return false;
}

function subpaso(s: Interno, dt: number, saltar: boolean, agachar: boolean): void {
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
  const d = s.velocidad * dt;
  s.distancia += d;
  for (const o of s.obstaculos) o.x -= d;
  s.proximaX -= d;
  s.obstaculos = s.obstaculos.filter((o) => o.x + o.ancho >= 0);
  s.puntaje = Math.floor(s.distancia / 25);
  // 5. Aparición
  while (s.proximaX <= 1100) {
    const a = siguiente(s.rng);
    const b = siguiente(a.a);
    const c = siguiente(b.a);
    s.rng = c.a;
    const r0 = a.valor, r1 = b.valor, r2 = c.valor;
    if (s.puntaje >= 100 && r0 < 0.3) {
      s.obstaculos.push({ tipo: 'aire', x: s.proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      const k = Math.floor(r2 * 3);
      s.obstaculos.push({ tipo: 'suelo', x: s.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    }
    s.proximaX += s.velocidad * (0.9 + 0.7 * r1);
  }
  // 6. Colisión
  if (colisiona(s)) {
    s.fase = 'fin';
    s.record = Math.max(s.record, s.puntaje);
  }
}

export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  if (e.fase !== 'jugando') return e;
  const p = e as Partial<Interno>;
  const s: Interno = {
    ...e,
    obstaculos: e.obstaculos.map((o) => ({ ...o })),
    proximaX: p.proximaX ?? 700,
    rng: p.rng ?? (e.semilla >>> 0),
  };
  let resto = ms;
  let primero = true;
  while (resto > 0 && s.fase === 'jugando') {
    const d = Math.min(16, resto);
    resto -= d;
    subpaso(s, d / 1000, primero && !!entrada.saltar, !!entrada.agachar);
    primero = false;
  }
  return s;
}
