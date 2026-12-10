import type { EventKind, FactoryReplay, ReplayEvent } from '../types/replay';

export type StageStatus = 'activa' | 'hecha' | 'pendiente';

export interface ReplayView {
  replay: FactoryReplay;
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

export const SPEEDS = [1, 2, 5, 10] as const;
export type Speed = (typeof SPEEDS)[number];

export const KIND_COLORS: Record<EventKind, string> = {
  SESSION: '#38BDF8', TOOL: '#94A3B8', FILE: '#10B981', CMD: '#A78BFA', GATE: '#F59E0B',
  EVAL: '#22D3EE', VISUAL: '#F472B6', REPAIR: '#F43F5E', WAIT: '#64748B',
};

const FACTORY_ORDER = ['dark', 'spec', 'bmad', 'openspec', 'cc-sdd', 'ralph', 'openhands', 'mini-swe'];

export const replayKey = (r: FactoryReplay) => r.prd.id + '/' + r.factory.id;

export function computeView(r: FactoryReplay, t: number): ReplayView {
  const visible = r.events.filter((e) => e.tMs <= t);
  const latest = visible.length ? visible[visible.length - 1] : null;
  const terminada = t >= r.totalDurationMs;
  const activeStage = terminada ? null : latest ? latest.etapa : r.factory.etapas[0].id;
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
    replay: r, latest, activeStage, stageCounts, stageStatus, tokens, usd,
    archivos: files.size, reparaciones, fallosSuite, rechazosVisuales,
    log: visible.slice(-50).reverse(),
    progreso: Math.min(100, Math.round((t / r.totalDurationMs) * 100)),
    terminada,
  };
}

export function orderReplays(rs: FactoryReplay[]): FactoryReplay[] {
  const rank = (id: string) => {
    const i = FACTORY_ORDER.indexOf(id);
    return i < 0 ? FACTORY_ORDER.length : i;
  };
  return [...rs].sort((a, b) => {
    const d = rank(a.factory.id) - rank(b.factory.id);
    if (d !== 0) return d;
    return a.factory.id < b.factory.id ? -1 : a.factory.id > b.factory.id ? 1 : 0;
  });
}

export function computeAll(rs: FactoryReplay[], t: number): ReplayView[] {
  return orderReplays(rs).map((r) => computeView(r, t));
}

export interface PrdInfo { id: string; nombre: string; }

export function listPrds(bundle: FactoryReplay[]): PrdInfo[] {
  const m = new Map<string, string>();
  for (const r of bundle) if (!m.has(r.prd.id)) m.set(r.prd.id, r.prd.nombre);
  return [...m.entries()]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export const replaysOfPrd = (bundle: FactoryReplay[], prdId: string) =>
  orderReplays(bundle.filter((r) => r.prd.id === prdId));

export function durationOf(bundle: FactoryReplay[], prdId: string, fabrica: string): number {
  const rs = replaysOfPrd(bundle, prdId);
  if (fabrica !== 'todas') {
    const r = rs.find((x) => x.factory.id === fabrica);
    if (r) return r.totalDurationMs;
  }
  return rs.reduce((m, r) => Math.max(m, r.totalDurationMs), 0);
}

export function addToBundle(bundle: FactoryReplay[], incoming: FactoryReplay[]): FactoryReplay[] {
  const out = [...bundle];
  for (const r of incoming) {
    const i = out.findIndex((x) => replayKey(x) === replayKey(r));
    if (i >= 0) out[i] = r;
    else out.push(r);
  }
  return out;
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export const fmtUsd = (n: number) => n.toFixed(2);
export const fmtUsdOrNone = (n: number | null) => (n === null || n === undefined ? 'sin precio' : n.toFixed(2));

export interface UrlState { prdId: string; fabrica: string; timeMs: number; isPlaying: boolean; }

export function parseUrlState(search: string, bundle: FactoryReplay[]): UrlState | null {
  const p = new URLSearchParams(search);
  const prd = p.get('prd');
  if (prd === null || !bundle.some((r) => r.prd.id === prd)) return null;
  const f = p.get('fabrica');
  const fabrica = f && bundle.some((r) => r.prd.id === prd && r.factory.id === f) ? f : 'todas';
  const dur = durationOf(bundle, prd, fabrica);
  const raw = p.get('t');
  let t = raw === null || raw.trim() === '' ? NaN : Number(raw);
  if (!Number.isFinite(t)) t = 0;
  t = Math.min(dur, Math.max(0, t));
  return { prdId: prd, fabrica, timeMs: t, isPlaying: p.get('play') !== '0' };
}

export function buildShareUrl(base: string, s: UrlState): string {
  const p = new URLSearchParams();
  p.set('prd', s.prdId);
  p.set('fabrica', s.fabrica);
  p.set('t', String(Math.round(s.timeMs)));
  p.set('play', s.isPlaying ? '1' : '0');
  return base + '?' + p.toString();
}

export function advanceClock(timeMs: number, deltaRealMs: number, speed: number, durationMs: number): number {
  return Math.min(durationMs, timeMs + deltaRealMs * 60 * speed);
}
