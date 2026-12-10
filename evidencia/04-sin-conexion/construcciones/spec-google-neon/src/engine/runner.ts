import { pasoMulberry32 } from './random';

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

interface InternoMotor {
  proximaX: number;
  rngEstado: number;
}

const INTERNO = Symbol('sin-conexion.interno');

type EstadoConInterno = Estado & {
  [INTERNO]?: InternoMotor;
};

const JUGADOR_X_MIN = 80;
const JUGADOR_X_MAX = 124;
const PROXIMA_X_INICIAL = 700;
const HORIZONTE_X = 1100;
const MAX_SUBPASO_MS = 16;

function adjuntarInterno(estado: Estado, interno: InternoMotor): Estado {
  const conInterno: EstadoConInterno = { ...estado };
  conInterno[INTERNO] = { ...interno };
  return conInterno;
}

function leerInterno(estado: Estado): InternoMotor {
  const existente = (estado as EstadoConInterno)[INTERNO];
  if (existente) {
    return { proximaX: existente.proximaX, rngEstado: existente.rngEstado };
  }
  return {
    proximaX: PROXIMA_X_INICIAL,
    rngEstado: estado.semilla >>> 0,
  };
}

export function nuevo(semilla: number, record: number): Estado {
  const base: Estado = {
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
  return adjuntarInterno(base, {
    proximaX: PROXIMA_X_INICIAL,
    rngEstado: semilla >>> 0,
  });
}

export function reiniciar(semilla: number, record: number): Estado {
  const inicial = nuevo(semilla, record);
  return adjuntarInterno(
    { ...inicial, fase: 'jugando' },
    {
      proximaX: PROXIMA_X_INICIAL,
      rngEstado: semilla >>> 0,
    },
  );
}

export function clonarEstadoPublico(e: Estado): Estado {
  return {
    fase: e.fase,
    semilla: e.semilla,
    t: e.t,
    distancia: e.distancia,
    puntaje: e.puntaje,
    record: e.record,
    velocidad: e.velocidad,
    y: e.y,
    vy: e.vy,
    agachado: e.agachado,
    obstaculos: e.obstaculos.map((o) => ({
      tipo: o.tipo,
      x: o.x,
      ancho: o.ancho,
      alto: o.alto,
      base: o.base,
    })),
  };
}

export function paso(e: Estado, ms: number, entrada: Entrada = {}): Estado {
  if (e.fase !== 'jugando' || !Number.isFinite(ms) || ms <= 0) {
    return e;
  }

  let { proximaX, rngEstado } = leerInterno(e);
  let fase: Fase = e.fase;
  let t = e.t;
  let distancia = e.distancia;
  let puntaje = e.puntaje;
  let record = e.record;
  let velocidad = e.velocidad;
  let y = e.y;
  let vy = e.vy;
  let agachado = e.agachado;
  let obstaculos: Obstaculo[] = e.obstaculos.map((o) => ({ ...o }));

  let restante = ms;
  let primerSubpaso = true;

  while (restante > 0 && fase === 'jugando') {
    const subMs = restante > MAX_SUBPASO_MS ? MAX_SUBPASO_MS : restante;
    restante -= subMs;
    const dt = subMs / 1000;

    // 1. Entrada
    const saltar = primerSubpaso ? Boolean(entrada.saltar) : false;
    primerSubpaso = false;
    agachado = Boolean(entrada.agachar) && y === 0;
    if (saltar && y === 0 && !agachado) {
      vy = 900;
    }

    // 2. Vertical
    if (y > 0 || vy > 0) {
      vy -= 2700 * dt;
      y += vy * dt;
      if (y <= 0) {
        y = 0;
        vy = 0;
      }
    }

    // 3. Velocidad
    t += dt * 1000;
    velocidad = Math.min(900, 300 + 12 * (t / 1000));

    // 4. Avance
    const avance = velocidad * dt;
    distancia += avance;
    proximaX -= avance;

    const vivos: Obstaculo[] = [];
    for (const o of obstaculos) {
      const nx = o.x - avance;
      if (nx + o.ancho >= 0) {
        vivos.push({ ...o, x: nx });
      }
    }
    obstaculos = vivos;
    puntaje = Math.floor(distancia / 25);

    // 5. Aparición
    while (proximaX <= HORIZONTE_X) {
      const p0 = pasoMulberry32(rngEstado);
      rngEstado = p0.estadoSiguiente;
      const p1 = pasoMulberry32(rngEstado);
      rngEstado = p1.estadoSiguiente;
      const p2 = pasoMulberry32(rngEstado);
      rngEstado = p2.estadoSiguiente;

      const r0 = p0.valor;
      const r1 = p1.valor;
      const r2 = p2.valor;

      if (puntaje >= 100 && r0 < 0.3) {
        obstaculos.push({
          tipo: 'aire',
          x: proximaX,
          ancho: 46,
          alto: 24,
          base: 38,
        });
      } else {
        const idx = Math.floor(r2 * 3);
        obstaculos.push({
          tipo: 'suelo',
          x: proximaX,
          ancho: 26 + idx * 17,
          alto: 40 + idx * 8,
          base: 0,
        });
      }

      proximaX += velocidad * (0.9 + 0.7 * r1);
    }

    // 6. Colisión (solapamiento estricto en ambos ejes)
    const h = agachado ? 30 : 60;
    let choco = false;
    for (const o of obstaculos) {
      if (
        JUGADOR_X_MIN < o.x + o.ancho &&
        JUGADOR_X_MAX > o.x &&
        y < o.base + o.alto &&
        y + h > o.base
      ) {
        choco = true;
        break;
      }
    }

    if (choco) {
      fase = 'fin';
      record = Math.max(record, puntaje);
    }
  }

  return adjuntarInterno(
    {
      fase,
      semilla: e.semilla,
      t,
      distancia,
      puntaje,
      record,
      velocidad,
      y,
      vy,
      agachado,
      obstaculos,
    },
    { proximaX, rngEstado },
  );
}
