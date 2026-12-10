import type { FactoryReplay, ReplayEvent } from '../types/replay';

export type StageStatus = 'activa' | 'hecha' | 'pendiente';
export interface ReplayView {
  visible: ReplayEvent[];
  latest: ReplayEvent | null;
  activeStage: string | null;
  stageCounts: Record<string, number>;
  stageStatus: Record<string, StageStatus>;
  tokens: number; usd: number; archivos: number; reparaciones: number; fallosSuite: number; rechazosVisuales: number;
  log: ReplayEvent[];
  progreso: number; terminada: boolean;
}

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.at(-1) ?? null;
  const terminada = t >= r.totalDurationMs;
  const activeStage = terminada ? null : latest ? latest.etapa : r.factory.etapas[0].id;
  const stageCounts: Record<string, number> = {};
  for (const s of r.factory.etapas) stageCounts[s.id] = 0;
  for (const e of visible) stageCounts[e.etapa] = (stageCounts[e.etapa] ?? 0) + 1;
  const stageStatus: Record<string, StageStatus> = {};
  for (const s of r.factory.etapas) {
    stageStatus[s.id] = s.id === activeStage ? 'activa' : stageCounts[s.id] > 0 ? 'hecha' : 'pendiente';
  }
  let tokens = 0, usd = 0, reparaciones = 0, fallosSuite = 0, rechazosVisuales = 0;
  const files = new Set<string>();
  for (const e of visible) {
    tokens += e.tokensDelta ?? 0;
    usd += e.usdDelta ?? 0;
    if (e.tipo === 'FILE' && e.filePath) files.add(e.filePath);
    if (e.tipo === 'REPAIR') reparaciones++;
    if (e.tipo === 'EVAL' && e.fallidos && e.fallidos.length > 0) fallosSuite++;
    if (e.tipo === 'VISUAL' && e.veredicto === 'FAIL') rechazosVisuales++;
  }
  return {
    visible, latest, activeStage, stageCounts, stageStatus, tokens, usd,
    archivos: files.size, reparaciones, fallosSuite, rechazosVisuales,
    log: visible.slice(-50).reverse(),
    progreso: Math.min(100, Math.round((t / r.totalDurationMs) * 100)),
    terminada,
  };
}

const ORDEN = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];

export function sortReplays(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (id: string) => { const i = ORDEN.indexOf(id); return i < 0 ? ORDEN.length : i; };
  return [...rs].sort((a, b) => {
    const d = rank(a.factory.id) - rank(b.factory.id);
    if (d !== 0) return d;
    return a.factory.id < b.factory.id ? -1 : a.factory.id > b.factory.id ? 1 : 0;
  });
}

export function computeAll(rs: FactoryReplay[], t: number) {
  return sortReplays(rs).map((r) => ({ replay: r, view: computeView(r, t) }));
}

export function formatClock(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const replayKey = (r: FactoryReplay) => r.prd.id + '/' + r.factory.id;

export const TYPE_COLORS: Record<string, string> = {
  SESSION: '#38BDF8', TOOL: '#94A3B8', FILE: '#10B981', CMD: '#A78BFA', GATE: '#F59E0B',
  EVAL: '#22D3EE', VISUAL: '#F472B6', REPAIR: '#F43F5E', WAIT: '#64748B',
};
