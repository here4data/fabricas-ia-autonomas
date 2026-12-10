import type { FactoryReplay } from '../types/replay';

export const MENSAJE_JSON_INVALIDO =
  'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

export function isValidReplay(x: unknown): x is FactoryReplay {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as Record<string, any>;
  if (r.schema !== 'factory-replay/2') return false;
  if (typeof r.prd?.id !== 'string') return false;
  if (typeof r.factory?.id !== 'string') return false;
  if (!Array.isArray(r.factory.etapas) || r.factory.etapas.length === 0) return false;
  if (typeof r.totalDurationMs !== 'number' || !(r.totalDurationMs > 0)) return false;
  if (!Array.isArray(r.events) || r.events.length === 0) return false;
  if (typeof r.resultado !== 'object' || r.resultado === null) return false;
  const ids = new Set<unknown>(r.factory.etapas.map((s: any) => s?.id));
  return r.events.every(
    (e: any) =>
      typeof e === 'object' && e !== null && typeof e.id === 'string' &&
      typeof e.tMs === 'number' && e.tMs >= 0 && ids.has(e.etapa),
  );
}

export interface ParsedReplays { replays: FactoryReplay[]; single: boolean; }

export function parseReplayText(text: string): ParsedReplays | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    return data.length > 0 && data.every(isValidReplay) ? { replays: data as FactoryReplay[], single: false } : null;
  }
  return isValidReplay(data) ? { replays: [data], single: true } : null;
}
