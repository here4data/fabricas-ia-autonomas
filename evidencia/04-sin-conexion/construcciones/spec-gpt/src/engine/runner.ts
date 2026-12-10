import { mulberry32 } from './random.ts';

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

const interno = Symbol('runner');
interface EstadoInterno { proximaX: number; azar: number }
type EstadoMotor = Estado & { [interno]?: EstadoInterno };

function inicioInterno(semilla: number): EstadoInterno {
  return { proximaX: 700, azar: semilla >>> 0 };
}

export function nuevo(semilla: number, record: number): EstadoMotor {
  return {
    fase: 'inicio', semilla, t: 0,
    distancia: 0, puntaje: 0, record, velocidad: 300,
    y: 0, vy: 0, agachado: false, obstaculos: [],
    [interno]: inicioInterno(semilla),
  };
}

export function paso(e: Estado, ms: number, entrada: Entrada): Estado {
  if (e.fase !== 'jugando' || !Number.isFinite(ms) || ms <= 0) return e;

  const { proximaX: siguiente, azar: anterior } = (e as EstadoMotor)[interno] ?? inicioInterno(e.semilla);
  let proximaX = siguiente;
  let azar = anterior;
  let fase: Fase = e.fase;
  let { t, distancia, puntaje, record, velocidad, y, vy, agachado, obstaculos } = e;

  for (let restante = ms; restante > 0 && fase === 'jugando';) {
    const duracion = Math.min(16, restante);
    const dt = duracion / 1000;

    agachado = !!entrada.agachar && y === 0;
    if (restante === ms && entrada.saltar && y === 0 && !agachado) vy = 900;

    if (y > 0 || vy > 0) {
      vy -= 2700 * dt;
      y += vy * dt;
      if (y <= 0) { y = 0; vy = 0; }
    }

    t += dt * 1000;
    velocidad = Math.min(900, 300 + 12 * (t / 1000));
    const avance = velocidad * dt;
    distancia += avance;
    obstaculos = obstaculos
      .map(o => ({ ...o, x: o.x - avance }))
      .filter(o => o.x + o.ancho >= 0);
    proximaX -= avance;
    puntaje = Math.floor(distancia / 25);

    while (proximaX <= 1100) {
      let r0: number, r1: number, r2: number;
      [azar, r0] = mulberry32(azar);
      [azar, r1] = mulberry32(azar);
      [azar, r2] = mulberry32(azar);
      const tamano = Math.floor(r2 * 3);
      obstaculos.push(puntaje >= 100 && r0 < 0.3
        ? { tipo: 'aire', x: proximaX, ancho: 46, alto: 24, base: 38 }
        : { tipo: 'suelo', x: proximaX, ancho: 26 + tamano * 17, alto: 40 + tamano * 8, base: 0 });
      proximaX += velocidad * (0.9 + 0.7 * r1);
    }

    const cima = y + (agachado ? 30 : 60);
    if (obstaculos.some(o => o.x < 124 && o.x + o.ancho > 80 && o.base < cima && o.base + o.alto > y)) {
      fase = 'fin';
      record = Math.max(record, puntaje);
    }
    restante -= duracion;
  }

  const resultado: EstadoMotor = {
    ...e, fase, t, distancia, puntaje, record, velocidad, y, vy, agachado, obstaculos,
    [interno]: { proximaX, azar },
  };
  return resultado;
}
