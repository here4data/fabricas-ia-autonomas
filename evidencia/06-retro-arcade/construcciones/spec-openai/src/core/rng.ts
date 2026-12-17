export function semilla(params: URLSearchParams): number {
  const valor = params.get('seed');
  if (valor && /^[+-]?\d+$/.test(valor)) return Number(BigInt.asUintN(32, BigInt(valor)));
  return Math.floor(Math.random() * 2 ** 32);
}

export function mulberry32(estado: number) {
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let n = Math.imul(estado ^ (estado >>> 15), estado | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
}
