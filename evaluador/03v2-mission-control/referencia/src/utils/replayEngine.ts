import type { FactoryReplay, ReplayView, StageStatus } from '../types/replay';

export const ORDER = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];
export const SPEEDS = [1, 2, 5, 10] as const;
export type Speed = (typeof SPEEDS)[number];
export const COMPRESSION = 60;
export const KIND_COLOR: Record<string, string> = {
  SESSION: '#38BDF8', TOOL: '#94A3B8', FILE: '#10B981', CMD: '#A78BFA', GATE: '#F59E0B', EVAL: '#22D3EE',
  VISUAL: '#F472B6', REPAIR: '#F43F5E', WAIT: '#64748B',
};

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.length ? visible[visible.length - 1] : null;
  const terminada = t >= r.totalDurationMs;
  const activeStage = terminada ? null : latest ? latest.etapa : r.factory.etapas[0].id;
  const stageCounts: Record<string, number> = {};
  const stageStatus: Record<string, StageStatus> = {};
  for (const s of r.factory.etapas) stageCounts[s.id] = 0;
  for (const e of visible) stageCounts[e.etapa] = (stageCounts[e.etapa] ?? 0) + 1;
  for (const s of r.factory.etapas)
    stageStatus[s.id] = s.id === activeStage ? 'activa' : stageCounts[s.id] > 0 ? 'hecha' : 'pendiente';
  const files = new Set(visible.filter((e) => e.tipo === 'FILE' && e.filePath).map((e) => e.filePath as string));
  return {
    visible, latest, activeStage, stageCounts, stageStatus,
    tokens: visible.reduce((a, e) => a + (e.tokensDelta ?? 0), 0),
    usd: visible.reduce((a, e) => a + (e.usdDelta ?? 0), 0),
    archivos: files.size,
    reparaciones: visible.filter((e) => e.tipo === 'REPAIR').length,
    fallosSuite: visible.filter((e) => e.tipo === 'EVAL' && e.fallidos && e.fallidos.length > 0).length,
    rechazosVisuales: visible.filter((e) => e.tipo === 'VISUAL' && e.veredicto === 'FAIL').length,
    log: visible.slice(-50).reverse(),
    progreso: Math.min(100, Math.round((t / r.totalDurationMs) * 100)),
    terminada,
  };
}

export function sortReplays(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (id: string) => (ORDER.indexOf(id) === -1 ? ORDER.length : ORDER.indexOf(id));
  return [...rs].sort((a, b) => rank(a.factory.id) - rank(b.factory.id) || a.factory.id.localeCompare(b.factory.id));
}

export function computeAll(rs: FactoryReplay[], t: number) {
  return sortReplays(rs).map((r) => ({ replay: r, view: computeView(r, t) }));
}

export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const key = (r: FactoryReplay) => `${r.prd.id}/${r.factory.id}`;
export const fmtInt = (n: number) => Math.round(n).toLocaleString('es-ES');
export const fmtUsd = (u: number | null) => (u === null ? 'sin precio' : u.toFixed(2));
export const curva = (c: number[]) => c.join(' → ');
