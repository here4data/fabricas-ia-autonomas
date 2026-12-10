export interface ResultadoRng {
  valor: number;
  estadoSiguiente: number;
}

export function pasoMulberry32(estadoActual: number): ResultadoRng {
  const a = (estadoActual + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  const valor = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  return { valor, estadoSiguiente: a };
}

export function crearMulberry32(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    const res = pasoMulberry32(a);
    a = res.estadoSiguiente;
    return res.valor;
  };
}

export function resolverSemilla(search: string, ahoraMs: number = Date.now()): number {
  const params = new URLSearchParams(search);
  const crudo = params.get('seed');
  if (crudo !== null) {
    const n = parseInt(crudo, 10);
    if (!Number.isNaN(n) && n >= 0) {
      return n;
    }
  }
  return Math.abs(Math.trunc(ahoraMs)) % 2147483647;
}
