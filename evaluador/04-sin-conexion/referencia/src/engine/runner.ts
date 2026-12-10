import { mulberry32 } from './random';

export type Fase = 'inicio' | 'jugando' | 'pausa' | 'fin';
export type TipoObstaculo = 'suelo' | 'aire';
export interface Obstaculo { tipo: TipoObstaculo; x: number; ancho: number; alto: number; base: number }
export interface Estado {
  fase: Fase; semilla: number; t: number; distancia: number; puntaje: number; record: number; velocidad: number;
  y: number; vy: number; agachado: boolean; obstaculos: Obstaculo[];
}
export interface Entrada { saltar?: boolean; agachar?: boolean }
export interface Interno extends Estado { proximaX: number; rng: ReturnType<typeof mulberry32>; finEn: number }

export const JX = 80, JANCHO = 44;

export function nuevo(semilla: number, record: number): Interno {
  return { fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record, velocidad: 300, y: 0, vy: 0,
    agachado: false, obstaculos: [], proximaX: 700, rng: mulberry32(semilla), finEn: 0 };
}

export function publico(e: Interno): Estado {
  const { proximaX: _p, rng: _r, finEn: _f, ...rest } = e;
  return { ...rest, obstaculos: e.obstaculos.map((o) => ({ ...o })) };
}

function choca(e: Interno): boolean {
  const h = e.agachado ? 30 : 60;
  return e.obstaculos.some((o) => JX < o.x + o.ancho && o.x < JX + JANCHO && e.y < o.base + o.alto && o.base < e.y + h);
}

function subpaso(e: Interno, dt: number, saltar: boolean, agachar: boolean) {
  e.agachado = agachar && e.y === 0;
  if (saltar && e.y === 0 && !e.agachado) e.vy = 900;
  if (e.y > 0 || e.vy > 0) {
    e.vy -= 2700 * dt;
    e.y += e.vy * dt;
    if (e.y <= 0) { e.y = 0; e.vy = 0; }
  }
  e.t += dt * 1000;
  e.velocidad = Math.min(900, 300 + 12 * (e.t / 1000));
  e.distancia += e.velocidad * dt;
  for (const o of e.obstaculos) o.x -= e.velocidad * dt;
  e.proximaX -= e.velocidad * dt;
  e.obstaculos = e.obstaculos.filter((o) => o.x + o.ancho >= 0);
  e.puntaje = Math.floor(e.distancia / 25);
  while (e.proximaX <= 1100) {
    const r0 = e.rng.siguiente(), r1 = e.rng.siguiente(), r2 = e.rng.siguiente();
    const k = Math.floor(r2 * 3);
    e.obstaculos.push(e.puntaje >= 100 && r0 < 0.3
      ? { tipo: 'aire', x: e.proximaX, ancho: 46, alto: 24, base: 38 }
      : { tipo: 'suelo', x: e.proximaX, ancho: 26 + k * 17, alto: 40 + k * 8, base: 0 });
    e.proximaX += e.velocidad * (0.9 + 0.7 * r1);
  }
  if (choca(e)) { e.fase = 'fin'; e.record = Math.max(e.record, e.puntaje); }
}

export function paso(e: Interno, ms: number, entrada: Entrada = {}): Interno {
  if (e.fase !== 'jugando') return e;
  let resto = ms, primero = true;
  while (resto > 0 && e.fase === 'jugando') {
    const d = Math.min(16, resto);
    resto -= d;
    subpaso(e, d / 1000, primero && !!entrada.saltar, !!entrada.agachar);
    primero = false;
  }
  return e;
}

export function tecla(e: Interno, nombre: 'saltar' | 'pausa', ahora: number): Interno {
  if (nombre === 'pausa') {
    if (e.fase === 'jugando') e.fase = 'pausa';
    else if (e.fase === 'pausa') e.fase = 'jugando';
    return e;
  }
  if (e.fase === 'inicio' || e.fase === 'pausa') { e.fase = 'jugando'; return e; }
  if (e.fase === 'fin' && ahora - e.finEn >= 400) {
    const n = nuevo(e.semilla, e.record);
    n.fase = 'jugando';
    return n;
  }
  return e;
}
