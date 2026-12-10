/** mulberry32 funcional: recibe el estado interno `a` y devuelve el nuevo `a` y el número en [0,1). */
export function siguiente(a: number): { a: number; r: number } {
  a = (a + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return { a, r: ((z ^ (z >>> 14)) >>> 0) / 4294967296 };
}
