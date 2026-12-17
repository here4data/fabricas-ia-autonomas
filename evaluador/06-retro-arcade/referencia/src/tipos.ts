import type { Sonido } from "./sonido";

export type IdJuego = "circo" | "pinball" | "tiro";

export interface Contexto {
  rng(): number;
  sonido: Sonido;
  opciones(): { reducirDestellos: boolean; reducirMovimiento: boolean };
}

export type TipoPuntero = "down" | "move" | "up";

export interface Juego {
  id: IdJuego;
  /** Un tick fijo de simulación (1/60 s). El Hub no lo llama en pausa. */
  tick(): void;
  dibujar(ctx: CanvasRenderingContext2D, ms: number): void;
  teclaAbajo(tecla: string, repetida: boolean): void;
  teclaArriba(tecla: string): void;
  soltarTodo(): void;
  puntero(tipo: TipoPuntero, x: number, y: number, tipoPuntero: string, boton: number): void;
  setPausa(p: boolean): void;
  puedePausar(): boolean;
  reiniciar(): void;
  destruir(): void;
  puntaje(): number;
  cursorOculto(): boolean;
  api: Record<string, unknown>;
  ayuda: string;
}

export const ANCHO = 800;
export const ALTO = 600;

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function finito(v: unknown, def = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : def;
}
