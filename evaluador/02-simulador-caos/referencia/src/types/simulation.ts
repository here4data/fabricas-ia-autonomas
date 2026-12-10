export interface SimulationParams {
  aiHype: number;
  dataGovernance: number;
  alignment: number;
}

export interface LiveKPIs {
  valueDeliveredPct: number;
  hallucinationRatePct: number;
  bottleneckRatePct: number;
  regimeName: string;
  regimeDiagnosis: string;
  regimeColor: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  state: 'healthy' | 'corrupted' | 'blocked';
  alpha: number;
  phase: number;
  evaluated: boolean;
}
