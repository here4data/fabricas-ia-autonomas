import type { FactoryReplay } from '../types/replay';

export const INVALID_MSG = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function isReplay(x: any): x is FactoryReplay {
  if (!x || x.schema !== 'factory-replay/2' || typeof x.prd?.id !== 'string' || typeof x.factory?.id !== 'string') return false;
  if (!Array.isArray(x.factory.etapas) || x.factory.etapas.length === 0) return false;
  if (typeof x.totalDurationMs !== 'number' || !(x.totalDurationMs > 0)) return false;
  if (!Array.isArray(x.events) || x.events.length === 0) return false;
  if (!x.resultado || typeof x.resultado !== 'object') return false;
  const ids = new Set(x.factory.etapas.map((s: { id: string }) => s.id));
  return x.events.every((e: { id: unknown; tMs: unknown; etapa: unknown }) =>
    typeof e?.id === 'string' && typeof e.tMs === 'number' && e.tMs >= 0 && ids.has(e.etapa as string));
}

export function parseReplays(x: unknown): FactoryReplay[] | null {
  if (Array.isArray(x)) return x.length > 0 && x.every(isReplay) ? (x as FactoryReplay[]) : null;
  return isReplay(x) ? [x] : null;
}
