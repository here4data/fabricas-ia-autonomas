import type { FactoryReplay } from '../types/replay';

function isObj(x: unknown): x is Record<string, any> {
  return typeof x === 'object' && x !== null;
}

export function isValidReplay(x: unknown): x is FactoryReplay {
  if (!isObj(x)) return false;
  if (x.schema !== 'factory-replay/2') return false;
  if (!isObj(x.prd) || typeof x.prd.id !== 'string') return false;
  if (!isObj(x.factory) || typeof x.factory.id !== 'string') return false;
  const etapas = x.factory.etapas;
  if (!Array.isArray(etapas) || etapas.length === 0) return false;
  if (typeof x.totalDurationMs !== 'number' || !(x.totalDurationMs > 0)) return false;
  if (!Array.isArray(x.events) || x.events.length === 0) return false;
  if (!isObj(x.resultado)) return false;
  const ids = new Set<unknown>(etapas.map((s: unknown) => (isObj(s) ? s.id : undefined)));
  return x.events.every(
    (e: unknown) =>
      isObj(e) && typeof e.id === 'string' && typeof e.tMs === 'number' && e.tMs >= 0 && ids.has(e.etapa),
  );
}

/** Devuelve las réplicas del texto o null si no es un archivo válido (§3.3). */
export function parseReplayFile(text: string): FactoryReplay[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    return data.length > 0 && data.every(isValidReplay) ? (data as FactoryReplay[]) : null;
  }
  return isValidReplay(data) ? [data] : null;
}
