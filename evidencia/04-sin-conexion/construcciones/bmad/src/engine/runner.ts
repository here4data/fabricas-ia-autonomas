import { siguiente } from './random';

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
  // Internos del motor (campos extra admitidos por PRD §4.7)
  proximaX: number;
  rng: number;
}
export interface Entrada {
  saltar?: boolean;
  agachar?: boolean;
}

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
export const ALTO_DE_PIE = 60;
export const ALTO_AGACHADO = 30;
const HORIZONTE = 1100;
const SUBPASO_MAX = 16;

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
    proximaX: 700,
    rng: semilla >>> 0,
  };
}

export function copiar(e: Estado): Estado {
  return { ...e, obstaculos: e.obstaculos.map((o) => ({ ...o })) };
}

function choca(e: Estado): boolean {
  const h = e.agachado ? ALTO_AGACHADO : ALTO_DE_PIE;
  const x0 = JUGADOR_X;
  const x1 = JUGADOR_X + JUGADOR_ANCHO;
  for (const o of e.obstaculos) {
    if (x0 < o.x + o.ancho && o.x < x1 && e.y < o.base + o.alto && o.base < e.y + h) return true;
  }
  return false;
}

function subpaso(e: Estado, dt: number, saltar: boolean, agachar: boolean): void {
  e.agachado = agachar && e.y === 0;
  if (saltar && e.y === 0 && !e.agachado) e.vy = 900;

  if (e.y > 0 || e.vy > 0) {
    e.vy -= 2700 * dt;
    e.y += e.vy * dt;
    if (e.y <= 0) {
      e.y = 0;
      e.vy = 0;
    }
  }

  e.t += dt * 1000;
  e.velocidad = Math.min(900, 300 + 12 * (e.t / 1000));

  const dx = e.velocidad * dt;
  e.distancia += dx;
  for (const o of e.obstaculos) o.x -= dx;
  e.proximaX -= dx;
  e.obstaculos = e.obstaculos.filter((o) => o.x + o.ancho >= 0);
  e.puntaje = Math.floor(e.distancia / 25);

  while (e.proximaX <= HORIZONTE) {
    const r0 = siguiente(e.rng);
    const r1 = siguiente(r0.a);
    const r2 = siguiente(r1.a);
    e.rng = r2.a;
    const tam = Math.floor(r2.valor * 3);
    if (e.puntaje >= 100 && r0.valor < 0.3) {
      e.obstaculos.push({ tipo: 'aire', x: e.proximaX, ancho: 46, alto: 24, base: 38 });
    } else {
      e.obstaculos.push({ tipo: 'suelo', x: e.proximaX, ancho: 26 + tam * 17, alto: 40 + tam * 8, base: 0 });
    }
    e.proximaX += e.velocidad * (0.9 + 0.7 * r1.valor);
  }

  if (choca(e)) {
    e.fase = 'fin';
    e.record = Math.max(e.record, e.puntaje);
  }
}

export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  if (e.fase !== 'jugando') return e;
  const s = copiar(e);
  let restante = ms;
  let primero = true;
  while (restante > 0 && s.fase === 'jugando') {
    const dtMs = Math.min(SUBPASO_MAX, restante);
    restante -= dtMs;
    subpaso(s, dtMs / 1000, primero && !!entrada.saltar, !!entrada.agachar);
    primero = false;
  }
  return s;
}
