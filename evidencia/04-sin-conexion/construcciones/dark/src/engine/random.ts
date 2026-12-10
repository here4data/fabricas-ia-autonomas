// mulberry32 (PRD §4.6). El estado interno `a` se devuelve para mantener el motor puro.
export function siguiente(a: number): { a: number; valor: number } {
  a = (a + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return { a, valor: ((z ^ (z >>> 14)) >>> 0) / 4294967296 };
}
