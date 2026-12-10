export interface SimulationParams {
  aiHype: number;         // [0..100], inicial: 85 (Velocidad y volumen de iniciativas IA)
  dataGovernance: number; // [0..100], inicial: 20 (Calidad, linaje y limpieza del dato)
  alignment: number;      // [0..100], inicial: 35 (Alineación estratégica entre negocio y TI)
}

export interface LiveKPIs {
  valueDeliveredPct: number;   // [0..100] % de decisiones que generan ROI real
  hallucinationRatePct: number;// [0..100] % de decisiones corruptas/alucinaciones
  bottleneckRatePct: number;   // [0..100] % de decisiones frenadas por silos/burocracia
  regimeName: string;          // Nombre del estado organizacional actual
  regimeDiagnosis: string;     // Explicación ejecutiva de 1-2 líneas
  regimeColor: string;         // Hex color del régimen (#EF4444 | #F59E0B | #3B82F6 | #10B981)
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
  evaluated: boolean; // Garantiza que la barrera en x = 48% evalúe la partícula una sola vez
}
