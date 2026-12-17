export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SeededRNG {
  private readonly initialSeed: number;
  private generator: () => number;

  constructor(seed: number) {
    this.initialSeed = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0x1337c0de;
    this.generator = mulberry32(this.initialSeed);
  }

  public reset(seed?: number): void {
    const s = seed !== undefined && Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : this.initialSeed;
    this.generator = mulberry32(s);
  }

  public fork(offset: number): SeededRNG {
    const derived = (this.initialSeed ^ Math.imul((offset + 1) >>> 0, 0x9e3779b1)) >>> 0;
    return new SeededRNG(derived);
  }

  public next(): number {
    return this.generator();
  }

  public range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  public int(min: number, maxInclusive: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(maxInclusive);
    if (hi <= lo) return lo;
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  public pick<T>(arr: readonly T[]): T {
    const idx = Math.floor(this.next() * arr.length);
    return arr[Math.min(arr.length - 1, Math.max(0, idx))] as T;
  }
}
