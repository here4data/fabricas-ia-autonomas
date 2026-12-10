import type { EventKind, FactoryReplay, ReplayEvent } from '../types/replay';

export const TYPE_COLORS: Record<EventKind, string> = {
  SESSION: '#38BDF8', TOOL: '#94A3B8', FILE: '#10B981', CMD: '#A78BFA', GATE: '#F59E0B',
  EVAL: '#22D3EE', VISUAL: '#F472B6', REPAIR: '#F43F5E', WAIT: '#64748B',
};

export type StageStatus = 'activa' | 'hecha' | 'pendiente';

export interface ReplayView {
  latest: ReplayEvent | null;
  activeStage: string | null;
  stageCounts: Record<string, number>;
  stageStatus: Record<string, StageStatus>;
  visible: ReplayEvent[];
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

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.at(-1) ?? null;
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
  const files = new Set<string>();
  let reparaciones = 0;
  let fallosSuite = 0;
  let rechazosVisuales = 0;
  for (const e of visible) {
    tokens += e.tokensDelta ?? 0;
    usd += e.usdDelta ?? 0;
    if (e.tipo === 'FILE' && e.filePath) files.add(e.filePath);
    if (e.tipo === 'REPAIR') reparaciones++;
    if (e.tipo === 'EVAL' && e.fallidos && e.fallidos.length > 0) fallosSuite++;
    if (e.tipo === 'VISUAL' && e.veredicto === 'FAIL') rechazosVisuales++;
  }
  return {
    latest, activeStage, stageCounts, stageStatus, visible, tokens, usd,
    archivos: files.size, reparaciones, fallosSuite, rechazosVisuales,
    log: visible.slice(-50).reverse(),
    progreso: Math.min(100, Math.round((t / r.totalDurationMs) * 100)),
    terminada: t >= r.totalDurationMs,
  };
}

const ORDER = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];

export function orderReplays(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (r: FactoryReplay) => {
    const i = ORDER.indexOf(r.factory.id);
    return i < 0 ? ORDER.length : i;
  };
  return [...rs].sort((a, b) => {
    const d = rank(a) - rank(b);
    if (d !== 0) return d;
    return a.factory.id < b.factory.id ? -1 : a.factory.id > b.factory.id ? 1 : 0;
  });
}

export function computeAll(rs: FactoryReplay[], t: number) {
  return orderReplays(rs).map((r) => ({ replay: r, view: computeView(r, t) }));
}

export function replayKey(r: FactoryReplay): string {
  return r.prd.id + '/' + r.factory.id;
}

export function prdIds(bundle: FactoryReplay[]): string[] {
  return Array.from(new Set(bundle.map((r) => r.prd.id))).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function formatClock(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function formatUsd(usd: number | null): string {
  return usd === null ? 'sin precio' : usd.toFixed(2);
}
