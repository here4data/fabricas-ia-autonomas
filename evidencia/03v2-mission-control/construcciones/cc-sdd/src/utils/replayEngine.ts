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

export const EVENT_COLORS: Record<EventKind, string> = {
  SESSION: '#38BDF8', TOOL: '#94A3B8', FILE: '#10B981', CMD: '#A78BFA', GATE: '#F59E0B',
  EVAL: '#22D3EE', VISUAL: '#F472B6', REPAIR: '#F43F5E', WAIT: '#64748B',
};

export const FACTORY_ORDER = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];

export const replayKey = (r: FactoryReplay): string => r.prd.id + '/' + r.factory.id;

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.length ? visible[visible.length - 1] : null;
  const activeStage = t >= r.totalDurationMs ? null : latest ? latest.etapa : r.factory.etapas[0].id;
  const stageCounts: Record<string, number> = {};
  for (const s of r.factory.etapas) stageCounts[s.id] = 0;
  for (const e of visible) if (e.etapa in stageCounts) stageCounts[e.etapa] += 1;
  const stageStatus: Record<string, 'activa' | 'hecha' | 'pendiente'> = {};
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
    terminada: t >= r.totalDurationMs,
  };
}

export function orderReplays(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (r: FactoryReplay) => {
    const i = FACTORY_ORDER.indexOf(r.factory.id);
    return i === -1 ? FACTORY_ORDER.length : i;
  };
  return [...rs].sort((a, b) => {
    const d = rank(a) - rank(b);
    if (d !== 0) return d;
    return a.factory.id < b.factory.id ? -1 : a.factory.id > b.factory.id ? 1 : 0;
  });
}

export function computeAll(rs: FactoryReplay[], t: number): { replay: FactoryReplay; view: ReplayView }[] {
  return orderReplays(rs).map((replay) => ({ replay, view: computeView(replay, t) }));
}

export function durationOf(rs: FactoryReplay[]): number {
  return rs.reduce((m, r) => Math.max(m, r.totalDurationMs), 0);
}

export function formatClock(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export function formatUsd(v: number): string { return v.toFixed(2); }
export function formatCurve(c: number[]): string { return c.join(' → '); }
