// mulberry32 de PRD §4.6: devuelve el número y el nuevo estado interno.
export function siguiente(estado: number): { valor: number; a: number } {
  const a = (estado + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  const valor = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  return { valor, a };
}
