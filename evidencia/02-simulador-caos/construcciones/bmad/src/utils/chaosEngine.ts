import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';

export const PARTICLE_COUNT = 140;
export const EMITTER_X = 0.12;
export const BARRIER_X = 0.48;
export const RECEIVER_X = 0.88;

export const STATE_COLORS = {
  healthy: '#10B981',
  corrupted: '#EF4444',
  blocked: '#F59E0B',
} as const;

export interface EvalCounters {
  evaluadas: number;
  corruptas: number;
  bloqueadas: number;
  sanas: number;
}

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

export function emptyCounters(): EvalCounters {
  return { evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 };
}

export function recycleParticle(p: Particle, width: number, height: number): void {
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
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 2.5 + Math.random() * 2,
      state: 'healthy',
      alpha: 1,
      phase: Math.random() * Math.PI * 2,
      evaluated: false,
    };
    recycleParticle(p, width, height);
    // Escalonar la emisión inicial para que el flujo sea continuo desde el primer frame
    p.x = width * (EMITTER_X + Math.random() * (BARRIER_X - EMITTER_X));
    list.push(p);
  }
  return list;
}

export function stepParticles(
  particles: Particle[],
  params: SimulationParams,
  kpis: LiveKPIs,
  width: number,
  height: number,
  time: number,
  dt: number,
  counters: EvalCounters,
): void {
  const baseVx = 1.2 + (params.aiHype / 100) * 3.8;
  const turbulence = (100 - params.alignment) / 25;
  const barrierX = width * BARRIER_X;
  const receiverX = width * RECEIVER_X;
  const centerY = height / 2;

  for (const p of particles) {
    const wave = Math.sin(p.phase + time * 0.05) * turbulence;

    if (p.state === 'healthy') {
      p.vx = baseVx;
      p.vy = wave;
      if (p.evaluated) {
        // Alineación suave hacia el centro del nodo receptor
        p.vy = wave * 0.3 + (centerY - p.y) * 0.03;
      }
    } else if (p.state === 'corrupted') {
      p.vx = baseVx;
      p.vy = wave * 2 + (Math.cos(p.phase) >= 0 ? 1 : -1) * 1.2;
      p.alpha -= 0.02 * dt;
    } else {
      p.alpha -= 0.025 * dt;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (!p.evaluated && p.x >= barrierX) {
      p.evaluated = true;
      const roll = Math.random() * 100;
      counters.evaluadas++;
      if (roll < kpis.hallucinationRatePct) {
        p.state = 'corrupted';
        counters.corruptas++;
      } else if (roll < kpis.hallucinationRatePct + kpis.bottleneckRatePct * 0.5) {
        p.state = 'blocked';
        p.vx = -Math.abs(p.vx) * 0.5;
        counters.bloqueadas++;
      } else {
        counters.sanas++;
      }
    }

    if (p.alpha <= 0 || p.x >= receiverX || p.x < 0 || p.y < 0 || p.y > height) {
      recycleParticle(p, width, height);
    }
  }
}
