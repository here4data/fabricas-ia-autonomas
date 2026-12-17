/** PRNG mulberry32: determinista para una semilla entera de 32 bits. */
export function mulberry32(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Con semilla usa mulberry32; sin semilla, Math.random. */
export function crearRng(semilla: number | null): () => number {
  return semilla === null ? () => Math.random() : mulberry32(semilla);
}
