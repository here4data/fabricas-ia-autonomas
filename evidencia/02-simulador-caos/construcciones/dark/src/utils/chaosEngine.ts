import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';

export const PARTICLE_COUNT = 140;
export const EMITTER_X = 0.12;
export const BARRIER_X = 0.48;
export const RECEIVER_X = 0.88;

export const DEFAULT_PARAMS: SimulationParams = { aiHype: 85, dataGovernance: 20, alignment: 35 };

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
    regimeName = 'Teatro de IA y Alucinaciones';
    regimeDiagnosis = 'Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio.';
    regimeColor = '#EF4444';
  } else if (bottleneckRatePct >= 50) {
    regimeName = 'Parálisis por Silos y Burocracia';
    regimeDiagnosis = 'Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas.';
    regimeColor = '#F59E0B';
  } else if (valueDeliveredPct >= 70 && hallucinationRatePct <= 15) {
    regimeName = 'Arquitectura ROOT Equilibrada';
    regimeDiagnosis = 'Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida.';
    regimeColor = '#10B981';
  } else {
    regimeName = 'Pilotos Aislados Sin Escala';
    regimeDiagnosis = 'Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal.';
    regimeColor = '#3B82F6';
  }

  return { valueDeliveredPct, hallucinationRatePct, bottleneckRatePct, regimeName, regimeDiagnosis, regimeColor };
}

export function resetParticle(p: Particle, width: number, height: number): void {
  p.x = width * EMITTER_X;
  p.y = height * (0.25 + Math.random() * 0.5);
  p.vx = 0;
  p.vy = 0;
  p.state = 'healthy';
  p.alpha = 1;
  p.evaluated = false;
}

export function createParticles(width: number, height: number): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p: Particle = {
      x: 0, y: 0, vx: 0, vy: 0,
      radius: 2 + Math.random() * 1.5,
      state: 'healthy', alpha: 1,
      phase: Math.random() * Math.PI * 2,
      evaluated: false,
    };
    resetParticle(p, width, height);
    // escalona la emisión inicial para que fluyan de forma continua
    p.x = width * EMITTER_X + Math.random() * width * (BARRIER_X - EMITTER_X) * 0.9;
    list.push(p);
  }
  return list;
}

export type EvalResult = 'healthy' | 'corrupted' | 'blocked';

/** Avanza una partícula un frame. Devuelve el resultado si fue evaluada en la barrera en este paso. */
export function stepParticle(
  p: Particle,
  params: SimulationParams,
  kpis: LiveKPIs,
  time: number,
  width: number,
  height: number,
  dt: number,
): EvalResult | null {
  let result: EvalResult | null = null;
  const baseVx = 1.2 + (params.aiHype / 100) * 3.8;
  const turb = (100 - params.alignment) / 25;
  const wave = Math.sin(p.phase + time * 0.05) * turb;

  if (p.state === 'healthy') {
    p.vx = baseVx;
    p.vy = wave;
  } else if (p.state === 'corrupted') {
    p.vx = baseVx;
  }

  if (!p.evaluated && p.x >= width * BARRIER_X) {
    p.evaluated = true;
    const roll = Math.random() * 100;
    if (roll < kpis.hallucinationRatePct) {
      p.state = 'corrupted';
      p.vy = wave * 2 + (p.y < height / 2 ? -1 : 1) * (1 + Math.random() * 1.5);
      result = 'corrupted';
    } else if (roll < kpis.hallucinationRatePct + kpis.bottleneckRatePct * 0.5) {
      p.state = 'blocked';
      p.vx = -Math.abs(baseVx) * 0.5;
      result = 'blocked';
    } else {
      p.state = 'healthy';
      result = 'healthy';
    }
  }

  if (p.state === 'corrupted') {
    const dir = p.y < height / 2 ? -1 : 1;
    p.vy = wave * 2 + dir * 2;
    p.alpha -= 0.02 * dt;
  } else if (p.state === 'blocked') {
    p.alpha -= 0.025 * dt;
  } else if (p.evaluated) {
    p.vy = wave * 0.3 + (height / 2 - p.y) * 0.04;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (p.alpha <= 0 || p.x >= width * RECEIVER_X || p.x < 0 || p.y < 0 || p.y > height) {
    resetParticle(p, width, height);
  }
  return result;
}
