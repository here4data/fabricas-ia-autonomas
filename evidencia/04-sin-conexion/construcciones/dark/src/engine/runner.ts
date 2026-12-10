import { siguiente } from './random.ts';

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

// Estado interno del motor: Estado público + proximaX y estado del PRNG.
export interface EstadoMotor extends Estado {
  proximaX: number;
  rng: number;
}

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
export const ALTO_PIE = 60;
export const ALTO_AGACHADO = 30;
const HORIZONTE = 1100;
const MAX_SUBPASO_MS = 16;

export function nuevo(semilla: number, record: number): EstadoMotor {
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
    proximaX: 700,
    rng: semilla >>> 0,
  };
}

// Nueva partida: equivale a nuevo(semilla, record) con fase 'jugando'.
export function iniciarPartida(e: Estado): EstadoMotor {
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

function subpaso(s: EstadoMotor, dt: number, entrada: Entrada, saltar: boolean): void {
  // 1. Entrada
  s.agachado = !!entrada.agachar && s.y === 0;
  if (saltar && s.y === 0 && !s.agachado) s.vy = 900;
  // 2. Vertical
  if (s.y > 0 || s.vy > 0) {
    s.vy -= 2700 * dt;
    s.y += s.vy * dt;
    if (s.y <= 0) {
      s.y = 0;
      s.vy = 0;
    }
  }
  // 3. Velocidad
  s.t += dt * 1000;
  s.velocidad = Math.min(900, 300 + 12 * (s.t / 1000));
  // 4. Avance
  s.distancia += s.velocidad * dt;
  for (const o of s.obstaculos) o.x -= s.velocidad * dt;
  s.proximaX -= s.velocidad * dt;
  s.obstaculos = s.obstaculos.filter((o) => !(o.x + o.ancho < 0));
  s.puntaje = Math.floor(s.distancia / 25);
  // 5. Aparición
  while (s.proximaX <= HORIZONTE) {
    const a = siguiente(s.rng);
    const b = siguiente(a.a);
    const c = siguiente(b.a);
    s.rng = c.a;
    const r0 = a.valor;
    const r1 = b.valor;
    const r2 = c.valor;
    if (s.puntaje >= 100 && r0 < 0.3) {
      s.obstaculos.push({ tipo: 'aire', x: s.proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      const k = Math.floor(r2 * 3);
      s.obstaculos.push({ tipo: 'suelo', x: s.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    }
    s.proximaX += s.velocidad * (0.9 + 0.7 * r1);
  }
  // 6. Colisión
  if (hayChoque(s)) {
    s.fase = 'fin';
    s.record = Math.max(s.record, s.puntaje);
  }
}

export function paso(e: Estado, ms: number, entrada: Entrada = {}): EstadoMotor {
  const base = e as EstadoMotor;
  const s: EstadoMotor = {
    ...base,
    obstaculos: base.obstaculos.map((o) => ({ ...o })),
    proximaX: base.proximaX ?? 700,
    rng: base.rng ?? base.semilla >>> 0,
  };
  if (s.fase !== 'jugando') return s;
  let resto = ms;
  let primero = true;
  while (resto > 0 && s.fase === 'jugando') {
    const sub = Math.min(MAX_SUBPASO_MS, resto);
    subpaso(s, sub / 1000, entrada, primero && !!entrada.saltar);
    primero = false;
    resto -= sub;
  }
  return s;
}

export function parsearSemilla(valor: string | null, ahora: number): number {
  if (valor !== null) {
    const n = parseInt(valor, 10);
    if (Number.isInteger(n) && n >= 0) return n;
  }
  return ahora % 2147483647;
}
