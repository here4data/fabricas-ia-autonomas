export function mulberry32(estado: number): [estado: number, valor: number] {
  const a = (estado + 0x6D2B79F5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return [a, ((z ^ (z >>> 14)) >>> 0) / 4294967296];
}
