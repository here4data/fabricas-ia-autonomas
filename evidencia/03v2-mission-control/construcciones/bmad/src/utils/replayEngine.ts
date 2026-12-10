import type { EventKind, FactoryReplay, ReplayView, StageStatus } from '../types/replay';

export const TYPE_COLORS: Record<EventKind, string> = {
  SESSION: '#38BDF8',
  TOOL: '#94A3B8',
  FILE: '#10B981',
  CMD: '#A78BFA',
  GATE: '#F59E0B',
  EVAL: '#22D3EE',
  VISUAL: '#F472B6',
  REPAIR: '#F43F5E',
  WAIT: '#64748B',
};

export const FACTORY_ORDER = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];

export const replayKey = (r: FactoryReplay) => `${r.prd.id}/${r.factory.id}`;

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.length ? visible[visible.length - 1] : null;
  const activeStage = t >= r.totalDurationMs ? null : latest ? latest.etapa : r.factory.etapas[0].id;
  const stageCounts: Record<string, number> = {};
  for (const s of r.factory.etapas) stageCounts[s.id] = 0;
  for (const e of visible) stageCounts[e.etapa] = (stageCounts[e.etapa] ?? 0) + 1;
  const stageStatus: Record<string, StageStatus> = {};
  for (const s of r.factory.etapas) {
    stageStatus[s.id] = s.id === activeStage ? 'activa' : stageCounts[s.id] > 0 ? 'hecha' : 'pendiente';
  }
  let tokens = 0;
  let usd = 0;
  let reparaciones = 0;
  let fallosSuite = 0;
  let rechazosVisuales = 0;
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
    visible,
    latest,
    activeStage,
    stageCounts,
    stageStatus,
    tokens,
    usd,
    archivos: files.size,
    reparaciones,
    fallosSuite,
    rechazosVisuales,
    log: visible.slice(-50).reverse(),
    progreso: Math.min(100, Math.round((t / r.totalDurationMs) * 100)),
    terminada: t >= r.totalDurationMs,
  };
}

export function sortFactories(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (id: string) => {
    const i = FACTORY_ORDER.indexOf(id);
    return i === -1 ? FACTORY_ORDER.length : i;
  };
  return [...rs].sort((a, b) => {
    const d = rank(a.factory.id) - rank(b.factory.id);
    if (d !== 0) return d;
    return a.factory.id < b.factory.id ? -1 : a.factory.id > b.factory.id ? 1 : 0;
  });
}

export function computeAll(rs: FactoryReplay[], t: number) {
  return sortFactories(rs).map((r) => ({ replay: r, view: computeView(r, t) }));
}

export function formatClock(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatUsd(n: number | null): string {
  return n === null ? 'sin precio' : n.toFixed(2);
}
