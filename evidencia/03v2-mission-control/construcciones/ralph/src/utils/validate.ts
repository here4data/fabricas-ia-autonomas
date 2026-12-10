import type { FactoryReplay } from '../types/replay';

function isObj(x: unknown): x is Record<string, any> {
  return typeof x === 'object' && x !== null;
}

export function isValidReplay(x: unknown): x is FactoryReplay {
  if (!isObj(x)) return false;
  if (x.schema !== 'factory-replay/2') return false;
  if (typeof x.prd?.id !== 'string') return false;
  if (typeof x.factory?.id !== 'string') return false;
  if (!Array.isArray(x.factory.etapas) || x.factory.etapas.length === 0) return false;
  if (typeof x.totalDurationMs !== 'number' || !(x.totalDurationMs > 0)) return false;
  if (!Array.isArray(x.events) || x.events.length === 0) return false;
  if (!isObj(x.resultado)) return false;
  const ids = new Set<unknown>(x.factory.etapas.map((s: any) => s?.id));
  return x.events.every(
    (e: any) => isObj(e) && typeof e.id === 'string' && typeof e.tMs === 'number' && e.tMs >= 0 && ids.has(e.etapa),
  );
}

/** Devuelve las réplicas si el JSON es válido, o null. */
export function parseLoaded(x: unknown): FactoryReplay[] | null {
  if (Array.isArray(x)) {
    return x.length > 0 && x.every(isValidReplay) ? (x as FactoryReplay[]) : null;
  }
  return isValidReplay(x) ? [x] : null;
}
