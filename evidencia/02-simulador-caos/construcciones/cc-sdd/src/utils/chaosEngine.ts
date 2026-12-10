import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';

export const INITIAL_PARAMS: SimulationParams = { aiHype: 85, dataGovernance: 20, alignment: 35 };

export const PRESETS: Record<'caos' | 'burocracia' | 'root', SimulationParams> = {
  caos: { aiHype: 95, dataGovernance: 15, alignment: 25 },
  burocracia: { aiHype: 25, dataGovernance: 85, alignment: 20 },
  root: { aiHype: 80, dataGovernance: 85, alignment: 90 },
};

export const PARTICLE_COUNT = 140;
export const SOURCE_X = 0.12;
export const BARRIER_X = 0.48;
export const TARGET_X = 0.88;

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
    regimeDiagnosis =
      'Alta inversión en modelos sobre datos fragmentados. Las decisiones colapsan antes de llegar a negocio.';
    regimeColor = '#EF4444';
  } else if (bottleneckRatePct >= 50) {
    regimeName = 'Parálisis por Silos y Burocracia';
    regimeDiagnosis =
      'Exceso de fricción organizacional. Las iniciativas quedan atrapadas en comités y aprobaciones eternas.';
    regimeColor = '#F59E0B';
  } else if (valueDeliveredPct >= 70 && hallucinationRatePct <= 15) {
    regimeName = 'Arquitectura ROOT Equilibrada';
    regimeDiagnosis =
      'Datos confiables, gobierno ágil y liderazgo alineado convierten la IA en ventaja competitiva sostenida.';
    regimeColor = '#10B981';
  } else {
    regimeName = 'Pilotos Aislados Sin Escala';
    regimeDiagnosis =
      'Existen casos de uso funcionando, pero la falta de sincronización impide capturar valor transversal.';
    regimeColor = '#3B82F6';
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

export interface EvalCounters {
  evaluadas: number;
  corruptas: number;
  bloqueadas: number;
  sanas: number;
}

export function createCounters(): EvalCounters {
  return { evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 };
}

export function resetCounters(c: EvalCounters): void {
  c.evaluadas = 0;
  c.corruptas = 0;
  c.bloqueadas = 0;
  c.sanas = 0;
}

export function recycleParticle(p: Particle, w: number, h: number): void {
  p.x = w * SOURCE_X;
  p.y = h * (0.25 + Math.random() * 0.5);
  p.vx = 0;
  p.vy = 0;
  p.state = 'healthy';
  p.alpha = 1;
  p.evaluated = false;
  p.phase = Math.random() * Math.PI * 2;
}

export function createParticle(w: number, h: number, spread = true): Particle {
  const p: Particle = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 2 + Math.random() * 1.8,
    state: 'healthy',
    alpha: 1,
    phase: Math.random() * Math.PI * 2,
    evaluated: false,
  };
  recycleParticle(p, w, h);
  if (spread) p.x = w * (SOURCE_X + Math.random() * 0.28);
  return p;
}

// Signo de desvío vertical de las partículas corruptas (se fija al mutar).
const deviation = new WeakMap<Particle, number>();

export function stepParticle(
  p: Particle,
  params: SimulationParams,
  k: LiveKPIs,
  w: number,
  h: number,
  time: number,
  dt: number,
  counters: EvalCounters,
): void {
  const baseVx = 1.2 + (params.aiHype / 100) * 3.8;
  const turbulence = Math.sin(p.phase + time * 0.05) * ((100 - params.alignment) / 25);

  if (p.state === 'healthy') {
    p.vx = baseVx;
    p.vy = turbulence;
    if (p.evaluated) {
      // Alineación suave hacia el centro vertical del nodo de negocio.
      p.vy = turbulence * 0.25 + (h * 0.5 - p.y) * 0.05;
    }
  } else if (p.state === 'corrupted') {
    p.vx = baseVx;
    p.vy = turbulence * 2 + (deviation.get(p) ?? 1) * 1.5;
  } else {
    // blocked: vx fijado al mutar (rebote); solo turbulencia vertical.
    p.vy = turbulence;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (!p.evaluated && p.x >= w * BARRIER_X) {
    p.evaluated = true;
    counters.evaluadas++;
    const roll = Math.random() * 100;
    if (roll < k.hallucinationRatePct) {
      p.state = 'corrupted';
      deviation.set(p, Math.random() < 0.5 ? -1 : 1);
      counters.corruptas++;
    } else if (roll < k.hallucinationRatePct + k.bottleneckRatePct * 0.5) {
      p.state = 'blocked';
      p.vx = -Math.abs(baseVx) * 0.5;
      counters.bloqueadas++;
    } else {
      p.state = 'healthy';
      counters.sanas++;
    }
  }

  if (p.state === 'corrupted') p.alpha -= 0.02 * dt;
  else if (p.state === 'blocked') p.alpha -= 0.025 * dt;

  if (p.alpha <= 0 || p.x >= w * TARGET_X || p.x < 0 || p.y < 0 || p.y > h) {
    recycleParticle(p, w, h);
  }
}
