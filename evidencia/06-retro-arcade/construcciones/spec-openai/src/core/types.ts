export const ids = ['circo', 'pinball', 'tiro'] as const;
export type Id = typeof ids[number];
export type Punto = { x: number; y: number };
export type Rect = Punto & { w: number; h: number };
export type Accion = 'izq' | 'der' | 'girar' | 'cargar' | 'tilt';
export type Entrada = {
  held: ReadonlySet<Accion>;
  pressed: ReadonlySet<Accion>;
  released: ReadonlySet<Accion>;
  puntero: Punto | null;
};
export type Preferencias = { reducirDestellos: boolean; reducirMovimiento: boolean; detalles: boolean };
export type Sonido = 'giro' | 'salto' | 'pop' | 'fallo' | 'premio' | 'flipper' | 'lanzar' | 'bumper' | 'tilt' | 'tiro' | 'acierto' | 'buho';
export type Emitir = (sonido: Sonido) => void;

export interface Juego {
  update(entrada: Entrada): void;
  render(ctx: CanvasRenderingContext2D, prefs: Preferencias): void;
  destroy(): void;
  get puntaje(): number;
  get terminado(): boolean;
  pausado: boolean;
  estado(): object;
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
