import type { LiveKPIs, Particle, SimulationParams } from "../types/simulation";

export const PARTICLE_COUNT = 140;
export const EMITTER_X = 0.12;
export const BARRIER_X = 0.48;
export const RECEIVER_X = 0.88;

export const COLOR_HEALTHY = "#10B981";
export const COLOR_CORRUPTED = "#EF4444";
export const COLOR_BLOCKED = "#F59E0B";

export const DEFAULT_PARAMS: SimulationParams = {
  aiHype: 85,
  dataGovernance: 20,
  alignment: 35,
};

export const PRESETS: Record<"caos" | "burocracia" | "root", SimulationParams> = {
  caos: { aiHype: 95, dataGovernance: 15, alignment: 25 },
  burocracia: { aiHype: 25, dataGovernance: 85, alignment: 20 },
  root: { aiHype: 80, dataGovernance: 85, alignment: 90 },
};

/** Cálculo determinista de KPIs y régimen (PRD §4.1). */
export function calculateLiveKPIs(params: SimulationParams): LiveKPIs {
  const H = params.aiHype / 100;
  const G = params.dataGovernance / 100;
  const A = params.alignment / 100;

  const rawChaos = Math.max(0, (H * 1.15 - G * 0.95) * 100);
  const hallucinationRatePct = Math.round(Math.min(95, rawChaos));

  const rawBottleneck = Math.max(0, ((1 - A) * 0.65 + Math.max(0, G - H) * 0.45) * 100);
  const bottleneckRatePct = Math.round(Math.min(90, rawBottleneck));

  const rawValue = (Math.min(H, G) * 0.55 + A * 0.45) * 100 - hallucinationRatePct * 0.35;
  const valueDeliveredPct = Math.round(Math.max(2, Math.min(98, rawValue)));

  let regimeName: string;
  let regimeDiagnosis: string;
  let regimeColor: string;

  if (hallucinationRatePct >= 45) {
    regimeName = "Teatro de IA y Alucinaciones";
    regimeDiagnosis =
      "Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio.";
    regimeColor = "#EF4444";
  } else if (bottleneckRatePct >= 50) {
    regimeName = "Parálisis por Silos y Burocracia";
    regimeDiagnosis =
      "Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas.";
    regimeColor = "#F59E0B";
  } else if (valueDeliveredPct >= 70 && hallucinationRatePct <= 15) {
    regimeName = "Arquitectura ROOT Equilibrada";
    regimeDiagnosis =
      "Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida.";
    regimeColor = "#10B981";
  } else {
    regimeName = "Pilotos Aislados Sin Escala";
    regimeDiagnosis =
      "Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal.";
    regimeColor = "#3B82F6";
  }

  return {
    valueDeliveredPct,
    hallucinationRatePct,
    bottleneckRatePct,
    regimeName,
    regimeDiagnosis,
    regimeColor,
  };
}

/** Velocidad horizontal base en px/frame. */
export function baseVelocityX(aiHype: number): number {
  return 1.2 + (aiHype / 100) * 3.8;
}

/** Turbulencia vertical determinista. */
export function turbulenceY(phase: number, time: number, alignment: number): number {
  return Math.sin(phase + time * 0.05) * ((100 - alignment) / 25);
}

export type Rng = () => number;

/** Reinicia una partícula en el emisor (x = 12%). */
export function recycleParticle(p: Particle, width: number, height: number, rng: Rng = Math.random): void {
  p.x = width * EMITTER_X;
  p.y = height * (0.25 + rng() * 0.5);
  p.vx = 0;
  p.vy = 0;
  p.state = "healthy";
  p.alpha = 1;
  p.evaluated = false;
}

/** Crea una partícula; con `spread` queda repartida entre el emisor y la barrera. */
export function createParticle(width: number, height: number, rng: Rng = Math.random, spread = false): Particle {
  const p: Particle = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 1.8 + rng() * 1.8,
    state: "healthy",
    alpha: 1,
    phase: rng() * Math.PI * 2,
    evaluated: false,
  };
  recycleParticle(p, width, height, rng);
  if (spread) {
    p.x = width * (EMITTER_X + rng() * (BARRIER_X - EMITTER_X) * 0.98);
  }
  return p;
}

export function shouldRecycle(p: Particle, width: number, height: number): boolean {
  return p.alpha <= 0 || p.x >= width * RECEIVER_X || p.x < 0 || p.y < 0 || p.y > height;
}

export interface StepEnv {
  width: number;
  height: number;
  params: SimulationParams;
  kpis: LiveKPIs;
  time: number; // tiempo de simulación en frames
  dt: number; // escala de frame (1 = 60 FPS)
  rng?: Rng;
  onEvaluate?: (state: Particle["state"]) => void;
}

/** Evalúa la partícula una sola vez al cruzar la barrera. */
function evaluateAtBarrier(p: Particle, env: StepEnv, turb: number, rng: Rng): void {
  p.evaluated = true;
  const roll = rng() * 100;
  const { hallucinationRatePct, bottleneckRatePct } = env.kpis;
  if (roll < hallucinationRatePct) {
    p.state = "corrupted";
    const dir = rng() < 0.5 ? -1 : 1;
    p.vy = dir * (1.5 + Math.abs(turb) * 2); // turbulencia duplicada + desvío
  } else if (roll < hallucinationRatePct + bottleneckRatePct * 0.5) {
    p.state = "blocked";
    p.vx = -Math.abs(baseVelocityX(env.params.aiHype)) * 0.5;
  } else {
    p.state = "healthy";
  }
  env.onEvaluate?.(p.state);
}

/** Un paso de física para una partícula. Devuelve true si fue reciclada. */
export function stepParticle(p: Particle, env: StepEnv): boolean {
  const { width, height, params, time, dt } = env;
  const rng = env.rng ?? Math.random;
  const base = baseVelocityX(params.aiHype);
  const turb = turbulenceY(p.phase, time, params.alignment);

  if (p.state === "healthy") {
    p.vx = base;
    p.vy = turb;
    if (p.evaluated) {
      // se alinea suavemente al centro vertical del nodo de negocio
      p.vy = turb * 0.35 + (height / 2 - p.y) * 0.04;
    }
  } else if (p.state === "corrupted") {
    p.vx = base;
    const dir = p.vy < 0 ? -1 : 1;
    p.vy = p.vy * 1 + dir * 0.12 * dt;
    p.alpha -= 0.02 * dt;
  } else {
    // blocked: conserva vx negativo (rebote), turbulencia suave
    p.vy = turb * 0.5;
    p.alpha -= 0.025 * dt;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (!p.evaluated && p.x >= width * BARRIER_X) {
    evaluateAtBarrier(p, env, turb, rng);
  }

  if (shouldRecycle(p, width, height)) {
    recycleParticle(p, width, height, rng);
    return true;
  }
  return false;
}
