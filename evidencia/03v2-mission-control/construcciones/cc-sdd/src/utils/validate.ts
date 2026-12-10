import type { FactoryReplay } from '../types/replay';

export function isValidReplay(x: unknown): x is FactoryReplay {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, any>;
  if (o.schema !== 'factory-replay/2') return false;
  if (typeof o.prd?.id !== 'string') return false;
  if (typeof o.factory?.id !== 'string') return false;
  if (!Array.isArray(o.factory.etapas) || o.factory.etapas.length === 0) return false;
  if (typeof o.totalDurationMs !== 'number' || !(o.totalDurationMs > 0)) return false;
  if (!Array.isArray(o.events) || o.events.length === 0) return false;
  if (typeof o.resultado !== 'object' || o.resultado === null) return false;
  const ids = new Set<unknown>(o.factory.etapas.map((s: any) => s?.id));
  return o.events.every(
    (e: any) => e && typeof e.id === 'string' && typeof e.tMs === 'number' && e.tMs >= 0 && ids.has(e.etapa),
  );
}

/** Devuelve las réplicas válidas o null si el contenido no es válido (incluye JSON mal formado). */
export function parseLoaded(text: string): FactoryReplay[] | null {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  if (Array.isArray(data)) {
    return data.length > 0 && data.every(isValidReplay) ? (data as FactoryReplay[]) : null;
  }
  return isValidReplay(data) ? [data] : null;
}
