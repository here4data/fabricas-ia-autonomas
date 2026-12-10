/** PRNG mulberry32 (PRD §4.6). Devuelve [siguiente estado interno, número en [0,1)]. */
export function mulberry32(a: number): [number, number] {
  a = (a + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return [a, ((z ^ (z >>> 14)) >>> 0) / 4294967296];
}
