export interface PRNG {
  next(): number;
  rango(min: number, max: number): number;
  entero(min: number, maxInclusivo: number): number;
  elegir<T>(lista: readonly T[]): T;
}

export function createMulberry32(seed: number): PRNG {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    rango(min: number, max: number): number {
      return min + next() * (max - min);
    },
    entero(min: number, maxInclusivo: number): number {
      return min + Math.floor(next() * (maxInclusivo - min + 1));
    },
    elegir<T>(lista: readonly T[]): T {
      return lista[Math.floor(next() * lista.length)];
    },
  };
}

export function generarSemillaCripto(): number {
  const buf = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf);
    return buf[0] >>> 0;
  }
  // Fallback determinista por reloj si crypto no existiera en un entorno minimal
  return (Date.now() ^ 0x9e3779b9) >>> 0;
}
