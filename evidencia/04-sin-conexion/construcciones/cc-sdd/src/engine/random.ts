// PRNG mulberry32 de PRD §4.6. El estado interno `a` vive en el estado del motor.
export function siguienteAleatorio(a: number): [number, number] {
  a = (a + 0x6d2b79f5) >>> 0;
  let z = Math.imul(a ^ (a >>> 15), a | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return [((z ^ (z >>> 14)) >>> 0) / 4294967296, a];
}

export function mulberry32(semilla: number): { siguiente(): number; estado(): number } {
  let a = semilla >>> 0;
  return {
    siguiente(): number {
      const [v, a2] = siguienteAleatorio(a);
      a = a2;
      return v;
    },
    estado(): number {
      return a;
    },
  };
}

/** `?seed=<n>`: parseInt base 10; si no es entero ≥ 0, `Date.now() % 2147483647`. */
export function parseSemilla(search: string, ahora: number): number {
  const valor = new URLSearchParams(search).get('seed');
  const n = valor === null ? NaN : parseInt(valor, 10);
  return Number.isInteger(n) && n >= 0 ? n : ahora % 2147483647;
}
