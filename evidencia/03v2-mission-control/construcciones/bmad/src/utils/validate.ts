import type { FactoryReplay } from '../types/replay';

const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);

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
    (e: any) =>
      isObj(e) && typeof e.id === 'string' && typeof e.tMs === 'number' && e.tMs >= 0 && ids.has(e.etapa),
  );
}

/** Devuelve las réplicas del JSON o null si no es válido. */
export function parseReplayFile(text: string): { replays: FactoryReplay[]; isArray: boolean } | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (Array.isArray(data)) {
    if (data.length > 0 && data.every(isValidReplay)) return { replays: data as FactoryReplay[], isArray: true };
    return null;
  }
  if (isValidReplay(data)) return { replays: [data], isArray: false };
  return null;
}
