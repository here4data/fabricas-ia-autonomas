import { mulberry32 } from './random';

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

export const JUGADOR = { x: 80, ancho: 44, alto: 60, altoAgachado: 30 } as const;
export const HORIZONTE = 1100;

const interno = Symbol('estado del motor');
type EstadoMotor = Estado & { [interno]?: { proximaX: number; azar: number } };

export function nuevo(semilla: number, record: number): Estado {
  const estado: EstadoMotor = {
    fase: 'inicio', semilla, t: 0,
    distancia: 0, puntaje: 0, record, velocidad: 300,
    y: 0, vy: 0, agachado: false, obstaculos: [],
    [interno]: { proximaX: 700, azar: semilla >>> 0 },
  };
  return estado;
}

function choca(e: Estado, o: Obstaculo): boolean {
  const alto = e.agachado ? JUGADOR.altoAgachado : JUGADOR.alto;
  return JUGADOR.x < o.x + o.ancho && JUGADOR.x + JUGADOR.ancho > o.x
    && e.y < o.base + o.alto && e.y + alto > o.base;
}

export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  if (e.fase !== 'jugando' || !Number.isFinite(ms) || ms <= 0) return e;

  const s: EstadoMotor = { ...e };
  let { proximaX, azar } = s[interno] ?? { proximaX: 700, azar: e.semilla >>> 0 };
  let saltar = entrada.saltar;

  while (ms > 0 && s.fase === 'jugando') {
    const subpaso = Math.min(ms, 16);
    const dt = subpaso / 1000;
    ms -= subpaso;

    s.agachado = Boolean(entrada.agachar) && s.y === 0;
    if (saltar && s.y === 0 && !s.agachado) s.vy = 900;
    saltar = false;

    if (s.y > 0 || s.vy > 0) {
      s.vy -= 2700 * dt;
      s.y += s.vy * dt;
      if (s.y <= 0) {
        s.y = 0;
        s.vy = 0;
      }
    }

    s.t += dt * 1000;
    s.velocidad = Math.min(900, 300 + 12 * (s.t / 1000));
    const avance = s.velocidad * dt;
    s.distancia += avance;
    s.obstaculos = s.obstaculos.map(o => ({ ...o, x: o.x - avance })).filter(o => o.x + o.ancho >= 0);
    proximaX -= avance;
    s.puntaje = Math.floor(s.distancia / 25);

    while (proximaX <= HORIZONTE) {
      let r0: number, r1: number, r2: number;
      [azar, r0] = mulberry32(azar);
      [azar, r1] = mulberry32(azar);
      [azar, r2] = mulberry32(azar);
      const tamano = Math.floor(r2 * 3);
      s.obstaculos.push(s.puntaje >= 100 && r0 < 0.3
        ? { tipo: 'aire', x: proximaX, ancho: 46, alto: 24, base: 38 }
        : { tipo: 'suelo', x: proximaX, ancho: 26 + tamano * 17, alto: 40 + tamano * 8, base: 0 });
      proximaX += s.velocidad * (0.9 + 0.7 * r1);
    }

    if (s.obstaculos.some(o => choca(s, o))) {
      s.fase = 'fin';
      s.record = Math.max(s.record, s.puntaje);
    }
  }

  s[interno] = { proximaX, azar };
  return s;
}
