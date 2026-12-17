export const DT = 1 / 60;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export type Pair<T> = [T, T];
export type Player = 0 | 1;
export type Cartucho = 'callebravo' | 'acropop' | 'canicazo';
export type Modo = '1J' | '2J' | 'RETO';
export const carts = ['callebravo', 'acropop', 'canicazo'] as const;
export const titles = { callebravo: 'CALLE BRAVO', acropop: 'ACRO-POP', canicazo: 'CANICAZO' };
export type Button = 'arriba' | 'abajo' | 'izquierda' | 'derecha' | 'A' | 'B' | 'START';
export interface Controls {
  down(n: Player, b: Button): boolean;
  press(n: Player, b: Button): boolean;
  release(n: Player, b: Button): boolean;
  pointer: number | null;
}

export class Input implements Controls {
  private held: Pair<Map<Button, Set<string>>> = [new Map(), new Map()];
  private pressed: Pair<Set<Button>> = [new Set(), new Set()];
  private released: Pair<Set<Button>> = [new Set(), new Set()];
  private pointerTarget: number | null = null;
  private dragging = false;
  get pointer() { return this.pointerTarget; }

  setPointer(x: number | null) {
    this.dragging = x !== null;
    if (x !== null) this.pointerTarget = x;
  }

  set(n: Player, b: Button, on: boolean, source: string) {
    const sources = this.held[n].get(b) ?? new Set<string>();
    if (on) {
      if (!sources.size) this.pressed[n].add(b);
      sources.add(source);
      this.held[n].set(b, sources);
    } else if (sources.delete(source) && !sources.size) {
      this.held[n].delete(b);
      this.released[n].add(b);
    }
  }
  down(n: Player, b: Button) { return this.held[n].has(b) || this.press(n, b); }
  press(n: Player, b: Button) { return this.pressed[n].has(b); }
  release(n: Player, b: Button) { return this.released[n].has(b); }
  next() {
    for (const set of [...this.pressed, ...this.released]) set.clear();
    if (!this.dragging) this.pointerTarget = null;
  }
  clear() {
    this.held.forEach(map => map.clear());
    this.dragging = false;
    this.next();
  }
}

export const axis = (input: Controls, n: Player, less: Button, more: Button) =>
  Number(input.down(n, more)) - Number(input.down(n, less));

export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let n = Math.imul(seed ^ (seed >>> 15), seed | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export type Effect = 'encendido' | 'menu' | 'insertar' | 'preparados' | 'fin' | 'salto' | 'golpe'
  | 'patada' | 'dano' | 'cura' | 'avance' | 'rebote' | 'globo' | 'escape' | 'combo'
  | 'oleada' | 'tirar' | 'choque' | 'canica' | 'ronda' | 'falta';
export type Emit = (effect: Effect, x?: number, y?: number) => void;

export function seededValue(text: string | null) {
  return text !== null && /^[-+]?\d+$/.test(text) ? Number(BigInt.asUintN(32, BigInt(text))) : null;
}
export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
