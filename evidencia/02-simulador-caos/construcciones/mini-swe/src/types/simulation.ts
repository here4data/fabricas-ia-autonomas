export interface SimulationParams {
  aiHype: number; // [0..100], inicial: 85
  dataGovernance: number; // [0..100], inicial: 20
  alignment: number; // [0..100], inicial: 35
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

export interface EvalStats {
  evaluadas: number;
  corruptas: number;
  bloqueadas: number;
  sanas: number;
}
