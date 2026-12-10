import type { EvalStats, LiveKPIs, Particle, SimulationParams } from '../types/simulation';

export const PARTICLE_COUNT = 140;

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

export function emptyStats(): EvalStats {
  return { evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 };
}

export function resetParticle(p: Particle, width: number, height: number): void {
  p.x = width * 0.12;
  p.y = height * (0.25 + Math.random() * 0.5);
  p.state = 'healthy';
  p.alpha = 1;
  p.evaluated = false;
  p.phase = Math.random() * Math.PI * 2;
}

export function createParticles(width: number, height: number): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p: Particle = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 2 + Math.random() * 2,
      state: 'healthy',
      alpha: 1,
      phase: 0,
      evaluated: false,
    };
    resetParticle(p, width, height);
    // Reparto inicial entre emisor y barrera para flujo continuo
    p.x = width * (0.12 + Math.random() * 0.34);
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
  stats: EvalStats,
): void {
  const baseVx = 1.2 + (params.aiHype / 100) * 3.8;
  const turbulence = (100 - params.alignment) / 25;
  const barrierX = width * 0.48;
  const targetX = width * 0.88;

  for (const p of particles) {
    const wave = Math.sin(p.phase + time * 0.05);

    if (p.state === 'healthy') {
      p.vx = baseVx;
      p.vy = wave * turbulence;
    } else if (p.state === 'corrupted') {
      p.vx = baseVx;
      const dir = p.phase > Math.PI ? 1 : -1;
      p.vy = wave * turbulence * 2 + dir * 1.5;
      p.alpha -= 0.02;
    } else {
      p.alpha -= 0.025;
    }

    p.x += p.vx;
    p.y += p.vy;

    if (!p.evaluated && p.x >= barrierX) {
      p.evaluated = true;
      stats.evaluadas += 1;
      const roll = Math.random() * 100;
      if (roll < kpis.hallucinationRatePct) {
        p.state = 'corrupted';
        stats.corruptas += 1;
      } else if (roll < kpis.hallucinationRatePct + kpis.bottleneckRatePct * 0.5) {
        p.state = 'blocked';
        p.vx = -Math.abs(p.vx) * 0.5;
        stats.bloqueadas += 1;
      } else {
        p.state = 'healthy';
        stats.sanas += 1;
      }
    }

    if (p.state === 'healthy' && p.evaluated) {
      p.y += (height / 2 - p.y) * 0.06;
    }

    if (p.state === 'blocked') {
      // vx permanece negativo (rebote); se mantiene el valor fijado en la evaluación
      p.vx = -Math.abs(p.vx);
    }

    if (p.alpha <= 0 || p.x >= targetX || p.x < 0 || p.y < 0 || p.y > height) {
      resetParticle(p, width, height);
    }
  }
}
