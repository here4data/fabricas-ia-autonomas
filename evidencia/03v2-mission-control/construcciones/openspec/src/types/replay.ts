export type EventKind = 'SESSION' | 'TOOL' | 'FILE' | 'CMD' | 'GATE' | 'EVAL' | 'VISUAL' | 'REPAIR' | 'WAIT';
export interface Stage { id: string; label: string; tipo: EventKind; }
export interface ReplayEvent {
  id: string; tMs: number; etapa: string; actor: string; tipo: EventKind; summary: string;
  rol?: string; filePath?: string; command?: string; candidato?: number; fallidos?: string[];
  veredicto?: 'PASS' | 'FAIL'; tokensDelta?: number; usdDelta?: number;
}
export interface FactoryReplay {
  schema: 'factory-replay/2';
  prd: { id: string; nombre: string };
  factory: { id: string; base: string; nombre: string; cliente: 'copilot' | 'claude'; modelo: string; etapas: Stage[] };
  startedAt: string; totalDurationMs: number; events: ReplayEvent[];
  resultado: { aceptada: boolean; curva: number[]; rechazosVisuales: number; minutos: number; usd: number | null; tokens: number };
}

export type StageStatus = 'activa' | 'hecha' | 'pendiente';

export interface ReplayView {
  visible: ReplayEvent[];
  latest: ReplayEvent | null;
  activeStage: string | null;
  stageCounts: Record<string, number>;
  stageStatus: Record<string, StageStatus>;
  tokens: number;
  usd: number;
  archivos: number;
  reparaciones: number;
  fallosSuite: number;
  rechazosVisuales: number;
  log: ReplayEvent[];
  progreso: number;
  terminada: boolean;
}
