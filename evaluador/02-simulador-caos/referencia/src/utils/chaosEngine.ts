import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';

export const INITIAL_PARAMS: SimulationParams = { aiHype: 85, dataGovernance: 20, alignment: 35 };
export const PARTICLE_COUNT = 140;

export function calculateLiveKPIs(params: SimulationParams): LiveKPIs {
  const H = params.aiHype / 100;
  const G = params.dataGovernance / 100;
  const A = params.alignment / 100;
  const rawChaos = Math.max(0, (H * 1.15 - G * 0.95) * 100);
  const hallucinationRatePct = Math.round(Math.min(95, rawChaos));
  const rawBottleneck = Math.max(0, ((1 - A) * 0.65 + Math.max(0, G - H) * 0.45) * 100);
  const bottleneckRatePct = Math.round(Math.min(90, rawBottleneck));
  const rawValue = (Math.min(H, G) * 0.55 + A * 0.45) * 100 - (hallucinationRatePct * 0.35);
  const valueDeliveredPct = Math.round(Math.max(2, Math.min(98, rawValue)));
  const base = { valueDeliveredPct, hallucinationRatePct, bottleneckRatePct };
  if (hallucinationRatePct >= 45) return { ...base, regimeName: 'Teatro de IA y Alucinaciones', regimeDiagnosis: 'Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio.', regimeColor: '#EF4444' };
  if (bottleneckRatePct >= 50) return { ...base, regimeName: 'Parálisis por Silos y Burocracia', regimeDiagnosis: 'Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas.', regimeColor: '#F59E0B' };
  if (valueDeliveredPct >= 70 && hallucinationRatePct <= 15) return { ...base, regimeName: 'Arquitectura ROOT Equilibrada', regimeDiagnosis: 'Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida.', regimeColor: '#10B981' };
  return { ...base, regimeName: 'Pilotos Aislados Sin Escala', regimeDiagnosis: 'Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal.', regimeColor: '#3B82F6' };
}

export function spawnParticle(width: number, height: number, spread = false): Particle {
  return {
    x: spread ? width * (0.12 + Math.random() * 0.76) : width * 0.12,
    y: height * (0.25 + Math.random() * 0.5),
    vx: 0, vy: 0, radius: 2 + Math.random() * 1.5, state: 'healthy', alpha: 1,
    phase: Math.random() * Math.PI * 2, evaluated: false,
  };
}

export interface StepStats { corrupted: number; blocked: number; healthy: number }

/** Avanza una partícula un frame. Devuelve el estado resultante si fue evaluada en este frame. */
export function stepParticle(p: Particle, params: SimulationParams, kpis: LiveKPIs, width: number, height: number,
  time: number): Particle['state'] | null {
  let evaluatedNow: Particle['state'] | null = null;
  const turbulence = (100 - params.alignment) / 25;
  if (p.state === 'healthy') {
    p.vx = 1.2 + (params.aiHype / 100) * 3.8;
    p.vy = Math.sin(p.phase + time * 0.05) * turbulence;
    if (p.evaluated) p.vy += (height * 0.5 - p.y) * 0.02;
  } else if (p.state === 'corrupted') {
    p.vy = Math.sin(p.phase + time * 0.05) * turbulence * 2 + (p.y < height / 2 ? -1.5 : 1.5);
    p.alpha -= 0.02;
  } else {
    p.alpha -= 0.025;
  }
  p.x += p.vx;
  p.y += p.vy;
  if (!p.evaluated && p.x >= width * 0.48) {
    p.evaluated = true;
    const roll = Math.random() * 100;
    if (roll < kpis.hallucinationRatePct) p.state = 'corrupted';
    else if (roll < kpis.hallucinationRatePct + kpis.bottleneckRatePct * 0.5) { p.state = 'blocked'; p.vx = -Math.abs(p.vx) * 0.5; }
    evaluatedNow = p.state;
  }
  if (p.alpha <= 0 || p.x >= width * 0.88 || p.x < 0 || p.y < 0 || p.y > height) {
    Object.assign(p, spawnParticle(width, height));
  }
  return evaluatedNow;
}
