import type { FactoryReplay } from '../types/replay';

export const JSON_ERROR = 'JSON inválido: se esperaba una réplica factory-replay/2 o un arreglo de réplicas.';

export function isValidReplay(x: unknown): x is FactoryReplay {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as any;
  if (r.schema !== 'factory-replay/2') return false;
  if (typeof r.prd?.id !== 'string') return false;
  if (typeof r.factory?.id !== 'string') return false;
  if (!Array.isArray(r.factory.etapas) || r.factory.etapas.length === 0) return false;
  if (typeof r.totalDurationMs !== 'number' || !(r.totalDurationMs > 0)) return false;
  if (!Array.isArray(r.events) || r.events.length === 0) return false;
  if (typeof r.resultado !== 'object' || r.resultado === null) return false;
  const ids = new Set<unknown>(r.factory.etapas.map((s: any) => s?.id));
  for (const e of r.events) {
    if (typeof e !== 'object' || e === null) return false;
    if (typeof e.id !== 'string') return false;
    if (typeof e.tMs !== 'number' || !(e.tMs >= 0)) return false;
    if (!ids.has(e.etapa)) return false;
  }
  return true;
}

export function parseLoaded(text: string): FactoryReplay[] | null {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  if (Array.isArray(data)) return data.length > 0 && data.every(isValidReplay) ? (data as FactoryReplay[]) : null;
  return isValidReplay(data) ? [data] : null;
}

export function parseLoadedFile(text: string): { replays: FactoryReplay[]; single: boolean } | null {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  if (Array.isArray(data)) {
    return data.length > 0 && data.every(isValidReplay) ? { replays: data as FactoryReplay[], single: false } : null;
  }
  return isValidReplay(data) ? { replays: [data], single: true } : null;
}
