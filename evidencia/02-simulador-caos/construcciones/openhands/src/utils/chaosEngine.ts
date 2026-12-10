import type { LiveKPIs, Particle, SimulationParams } from "../types/simulation";

export const PARTICLE_COUNT = 140;
export const SOURCE_X = 0.12;
export const BARRIER_X = 0.48;
export const TARGET_X = 0.88;

export const INITIAL_PARAMS: SimulationParams = {
  aiHype: 85,
  dataGovernance: 20,
  alignment: 35,
};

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
    regimeDiagnosis = "Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio.";
    regimeColor = "#EF4444";
  } else if (bottleneckRatePct >= 50) {
    regimeName = "Parálisis por Silos y Burocracia";
    regimeDiagnosis = "Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas.";
    regimeColor = "#F59E0B";
  } else if (valueDeliveredPct >= 70 && hallucinationRatePct <= 15) {
    regimeName = "Arquitectura ROOT Equilibrada";
    regimeDiagnosis = "Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida.";
    regimeColor = "#10B981";
  } else {
    regimeName = "Pilotos Aislados Sin Escala";
    regimeDiagnosis = "Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal.";
    regimeColor = "#3B82F6";
  }

  return { valueDeliveredPct, hallucinationRatePct, bottleneckRatePct, regimeName, regimeDiagnosis, regimeColor };
}

export function respawnParticle(p: Particle, width: number, height: number): void {
  p.x = width * SOURCE_X;
  p.y = height * (0.25 + Math.random() * 0.5);
  p.vx = 0;
  p.vy = 0;
  p.state = "healthy";
  p.alpha = 1;
  p.evaluated = false;
}

/** Crea exactamente PARTICLE_COUNT partículas, escalonadas entre la fuente y la barrera. */
export function createParticles(width: number, height: number): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p: Particle = {
      x: 0, y: 0, vx: 0, vy: 0,
      radius: 2.5 + Math.random() * 2,
      state: "healthy",
      alpha: 1,
      phase: Math.random() * Math.PI * 2,
      evaluated: false,
    };
    respawnParticle(p, width, height);
    p.x = width * (SOURCE_X + Math.random() * (BARRIER_X - SOURCE_X) * 0.95);
    list.push(p);
  }
  return list;
}

export type EvalResult = "healthy" | "corrupted" | "blocked";

/**
 * Avanza una partícula un paso (dt en frames de 60 FPS). Devuelve el resultado
 * de la evaluación si la partícula cruzó la barrera en este paso; si no, null.
 */
export function stepParticle(
  p: Particle,
  params: SimulationParams,
  kpis: LiveKPIs,
  time: number,
  dt: number,
  width: number,
  height: number
): EvalResult | null {
  const baseVx = 1.2 + (params.aiHype / 100) * 3.8;
  const turbulence = Math.sin(p.phase + time * 0.05) * ((100 - params.alignment) / 25);
  const centerY = height * 0.5;
  let result: EvalResult | null = null;

  if (p.state === "healthy") {
    p.vx = baseVx;
    p.vy = turbulence;
    if (p.evaluated) {
      // Se alinea suavemente hacia el centro vertical del nodo de negocio.
      p.vy = turbulence * 0.35 + (centerY - p.y) * 0.04;
    }
  } else if (p.state === "corrupted") {
    p.vx = baseVx;
    const dir = Math.cos(p.phase) >= 0 ? 1 : -1;
    p.vy = turbulence * 2 + dir * 2.2;
    p.alpha -= 0.02 * dt;
  } else {
    p.vx = -Math.abs(p.vx || baseVx) * (p.vx < 0 ? 1 : 0.5);
    p.vy = turbulence * 0.5;
    p.alpha -= 0.025 * dt;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (!p.evaluated && p.x >= width * BARRIER_X) {
    p.evaluated = true;
    const roll = Math.random() * 100;
    if (roll < kpis.hallucinationRatePct) {
      p.state = "corrupted";
      result = "corrupted";
    } else if (roll < kpis.hallucinationRatePct + kpis.bottleneckRatePct * 0.5) {
      p.state = "blocked";
      p.vx = -Math.abs(p.vx) * 0.5;
      result = "blocked";
    } else {
      p.state = "healthy";
      result = "healthy";
    }
  }

  if (p.alpha <= 0 || p.x >= width * TARGET_X || p.x < 0 || p.y < 0 || p.y > height) {
    respawnParticle(p, width, height);
  }
  return result;
}
