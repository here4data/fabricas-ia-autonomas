import type { EventKind, FactoryReplay, ReplayEvent } from '../types/replay';

export interface ReplayView {
  visible: ReplayEvent[];
  latest: ReplayEvent | null;
  activeStage: string | null;
  stageCounts: Record<string, number>;
  stageStatus: Record<string, 'activa' | 'hecha' | 'pendiente'>;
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

export function colorOf(tipo: string): string {
  return (TYPE_COLORS as Record<string, string>)[tipo] ?? '#94A3B8';
}

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.length ? visible[visible.length - 1] : null;
  const terminada = t >= r.totalDurationMs;
  const activeStage = terminada ? null : latest ? latest.etapa : r.factory.etapas[0].id;
  const stageCounts: Record<string, number> = {};
  for (const s of r.factory.etapas) stageCounts[s.id] = 0;
  for (const e of visible) if (e.etapa in stageCounts) stageCounts[e.etapa] += 1;
  const stageStatus: ReplayView['stageStatus'] = {};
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
    if (e.tipo === 'REPAIR') reparaciones += 1;
    if (e.tipo === 'EVAL' && Array.isArray(e.fallidos) && e.fallidos.length > 0) fallosSuite += 1;
    if (e.tipo === 'VISUAL' && e.veredicto === 'FAIL') rechazosVisuales += 1;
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
    terminada,
  };
}

const ORDER = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];

export function sortFactories(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (id: string) => {
    const i = ORDER.indexOf(id);
    return i === -1 ? ORDER.length : i;
  };
  return [...rs].sort((a, b) => {
    const d = rank(a.factory.id) - rank(b.factory.id);
    if (d !== 0) return d;
    return a.factory.id < b.factory.id ? -1 : a.factory.id > b.factory.id ? 1 : 0;
  });
}

export function computeAll(rs: FactoryReplay[], t: number): { replay: FactoryReplay; view: ReplayView }[] {
  return sortFactories(rs).map((replay) => ({ replay, view: computeView(replay, t) }));
}

export function replayKey(r: FactoryReplay): string {
  return r.prd.id + '/' + r.factory.id;
}

export function formatClock(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function listPrds(bundle: FactoryReplay[]): { id: string; nombre: string }[] {
  const map = new Map<string, string>();
  for (const r of bundle) if (!map.has(r.prd.id)) map.set(r.prd.id, r.prd.nombre ?? r.prd.id);
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([id, nombre]) => ({ id, nombre }));
}

export function durationOf(rs: FactoryReplay[]): number {
  return rs.reduce((m, r) => Math.max(m, r.totalDurationMs), 0);
}
