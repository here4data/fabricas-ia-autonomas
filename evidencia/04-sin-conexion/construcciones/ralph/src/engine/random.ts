/** mulberry32 (PRD §4.6). El estado interno `a` se pasa y se devuelve: sin efectos laterales. */
export function siguiente(a: number): { valor: number; a: number } {
  a = (a + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return { valor: ((z ^ (z >>> 14)) >>> 0) / 4294967296, a };
}

/** `?seed=` (PRD §4.6). */
export function leerSemilla(param: string | null): number {
  if (param !== null) {
    const n = parseInt(param, 10);
    if (Number.isInteger(n) && n >= 0) return n;
  }
  return Date.now() % 2147483647;
}
