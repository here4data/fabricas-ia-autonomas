export type Cartucho = 'callebravo' | 'acropop' | 'canicazo';
export type Modo = '1J' | '2J' | 'RETO';
export type Boton = 'arriba' | 'abajo' | 'izquierda' | 'derecha' | 'A' | 'B' | 'START';
export type Input = Record<Boton, boolean>;
export const botones: Boton[] = ['arriba', 'abajo', 'izquierda', 'derecha', 'A', 'B', 'START'];
export const vacio = (): Input => ({ arriba: false, abajo: false, izquierda: false, derecha: false, A: false, B: false, START: false });
export function mulberry32(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export interface Juego {
    estado(): unknown;
    fixture(nombre: string, ...args: unknown[]): void;
    paso(inputs: Input[]): void;
    fase: string;
    puntajes(): number[];
    dibujar(ctx: CanvasRenderingContext2D): void;
}
export const paleta = ['#171628', '#30243e', '#51405b', '#80566b', '#bd7771', '#f3b68a', '#fbe6b0', '#fff8df', '#c94754', '#e9824e', '#edc95e', '#7bab68', '#397c70', '#345c83', '#618fb1', '#a6c8ca'];
export function rect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: number) { c.fillStyle = paleta[color]; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
