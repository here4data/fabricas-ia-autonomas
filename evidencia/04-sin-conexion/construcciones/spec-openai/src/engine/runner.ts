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

interface EstadoInterno extends Estado {
  proximaX: number;
  a: number;
}

export const JUGADOR_X = 80;
export const JUGADOR_ANCHO = 44;
export const HORIZONTE = 1100;

export function alturaJugador(agachado: boolean): number {
  return agachado ? 30 : 60;
}

export function nuevo(semilla: number, record: number): Estado {
  const inicial: EstadoInterno = {
    fase: 'inicio', semilla, t: 0, distancia: 0, puntaje: 0, record,
    velocidad: 300, y: 0, vy: 0, agachado: false, obstaculos: [],
    proximaX: 700, a: semilla >>> 0,
  };
  return inicial;
}

export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  if (e.fase !== 'jugando' || !Number.isFinite(ms) || ms <= 0) return e;
  if (!('proximaX' in e && typeof e.proximaX === 'number' && 'a' in e && typeof e.a === 'number')) {
    throw new Error('El estado debe proceder del motor.');
  }
  const siguiente: EstadoInterno = { ...e, proximaX: e.proximaX, a: e.a };
  let saltar = entrada.saltar;

  while (ms > 0 && siguiente.fase === 'jugando') {
    const tramo = Math.min(16, ms);
    const dt = tramo / 1000;
    ms -= tramo;

    siguiente.agachado = !!entrada.agachar && siguiente.y === 0;
    if (saltar && siguiente.y === 0 && !siguiente.agachado) siguiente.vy = 900;
    saltar = false;

    if (siguiente.y > 0 || siguiente.vy > 0) {
      siguiente.vy -= 2700 * dt;
      siguiente.y += siguiente.vy * dt;
      if (siguiente.y <= 0) siguiente.y = siguiente.vy = 0;
    }

    siguiente.t += dt * 1000;
    siguiente.velocidad = Math.min(900, 300 + 12 * (siguiente.t / 1000));
    const avance = siguiente.velocidad * dt;
    siguiente.distancia += avance;
    siguiente.proximaX -= avance;
    siguiente.obstaculos = siguiente.obstaculos
      .map(o => ({ ...o, x: o.x - avance }))
      .filter(o => o.x + o.ancho >= 0);
    siguiente.puntaje = Math.floor(siguiente.distancia / 25);

    while (siguiente.proximaX <= HORIZONTE) {
      const [a0, r0] = mulberry32(siguiente.a);
      const [a1, r1] = mulberry32(a0);
      const [a2, r2] = mulberry32(a1);
      siguiente.a = a2;
      const x = siguiente.proximaX;
      const k = Math.floor(r2 * 3);
      siguiente.obstaculos.push(siguiente.puntaje >= 100 && r0 < 0.3
        ? { tipo: 'aire', x, ancho: 46, alto: 24, base: 38 }
        : { tipo: 'suelo', x, ancho: 26 + 17 * k, alto: 40 + 8 * k, base: 0 });
      siguiente.proximaX += siguiente.velocidad * (0.9 + 0.7 * r1);
    }

    const arriba = siguiente.y + alturaJugador(siguiente.agachado);
    if (siguiente.obstaculos.some(o => JUGADOR_X < o.x + o.ancho
      && JUGADOR_X + JUGADOR_ANCHO > o.x && siguiente.y < o.base + o.alto && arriba > o.base)) {
      siguiente.fase = 'fin';
      siguiente.record = Math.max(siguiente.record, siguiente.puntaje);
    }
  }
  return siguiente;
}
