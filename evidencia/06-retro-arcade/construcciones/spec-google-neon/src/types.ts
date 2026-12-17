export type JuegoId = 'circo' | 'pinball' | 'tiro';
export type PantallaId = 'menu' | JuegoId;
export type ModoAlmacenamiento = 'local' | 'memoria';

export interface Records {
  circo: number;
  pinball: number;
  tiro: number;
}

export interface EstadoArcade {
  pantalla: PantallaId;
  seleccion: 0 | 1 | 2;
  records: Records;
  almacenamiento: ModoAlmacenamiento;
  mute: boolean;
  reducirDestellos: boolean;
  reducirMovimiento: boolean;
  simulaciones: number;
  tick: number;
}

export interface MenuItemRect {
  juego: JuegoId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AcrobataEstado {
  x: number;
  y: number;
  vx: number;
  vy: number;
  enVuelo: boolean;
}

export interface GloboEstado {
  x: number;
  vivo: boolean;
}

export interface FilaGlobosEstado {
  puntos: number;
  direccion: -1 | 1;
  globos: GloboEstado[];
}

export type FaseCirco = 'intro' | 'jugando' | 'pausa' | 'transicion' | 'fin';

export interface EstadoCirco {
  fase: FaseCirco;
  puntaje: number;
  vidas: number;
  nivel: number;
  pivoteX: number;
  orientacion: 'izq' | 'der';
  acrobatas: AcrobataEstado[];
  filas: FilaGlobosEstado[];
}

export interface CircoAPI {
  estado(): EstadoCirco;
  impulso(d: number, v: number): { vy: number; angulo: number };
  fixture(nombre: string, ...args: number[]): void;
}

export type FasePinball = 'lanzamiento' | 'jugando' | 'tilt' | 'pausa' | 'fin';

export interface EstadoPinball {
  fase: FasePinball;
  puntaje: number;
  bolas: number;
  multiplicador: 1 | 2;
  carriles: [boolean, boolean, boolean];
  tilt: boolean;
  bola: { x: number; y: number; vx: number; vy: number; r: number };
  flippers: { izq: number; der: number };
  carga: number;
  bumpers: { x: number; y: number; r: number }[];
  tick: number;
}

export interface PinballAPI {
  estado(): EstadoPinball;
  zonaLibre(): { x: number; y: number };
  carrilesPos(): { x: number; y: number }[];
  drenajePos(): { x: number; y: number };
  colocarBola(x: number, y: number, vx: number, vy: number): void;
}

export type FaseTiro =
  | 'INTRO_COMPANION'
  | 'SPAWN'
  | 'FLYING'
  | 'HIT_FALL'
  | 'FLY_AWAY'
  | 'COMPANION_RETRIEVE'
  | 'COMPANION_SHRUG'
  | 'NEXT_WAVE'
  | 'LEVEL_RESULT'
  | 'NEXT_LEVEL'
  | 'GAME_OVER';

export type EstadoPato = 'volando' | 'cayendo' | 'huyendo' | 'fuera';

export interface PatoEstado {
  id: number;
  x: number;
  y: number;
  vivo: boolean;
  estado: EstadoPato;
}

export interface EstadoTiro {
  fase: FaseTiro;
  nivel: number;
  umbral: number;
  patosNivel: number;
  aciertos: number;
  balas: number;
  tiempoRestante: number;
  puntaje: number;
  destello: boolean;
  patos: PatoEstado[];
}

export interface TiroAPI {
  estado(): EstadoTiro;
  disparar(x: number, y: number): void;
}

export type JuegoAPI = CircoAPI | PinballAPI | TiroAPI;

export interface ArcadeAPI {
  estado(): EstadoArcade;
  paso(ms: number): void;
  abrir(j: JuegoId): void;
  menu(): void;
  menuItems(): MenuItemRect[];
  juego(): JuegoAPI | null;
}

export type ActionId =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'action'
  | 'flipLeft'
  | 'flipRight'
  | 'plunger'
  | 'tilt';

export interface InputSnapshot {
  isActive(action: ActionId): boolean;
  wasJustPressed(action: ActionId): boolean;
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
}

export interface RenderOptions {
  reducirDestellos: boolean;
  reducirMovimiento: boolean;
  record: number;
  tick: number;
}

export interface JuegoModulo {
  readonly id: JuegoId;
  updateTick(input: InputSnapshot): void;
  render(ctx: CanvasRenderingContext2D, opts: RenderOptions): void;
  reset(): void;
  destroy(): void;
  togglePause(): void;
  pauseFromBlur(): void;
  getScore(): number;
  getPublicAPI(): JuegoAPI;
  isPointerHidden(): boolean;
  onCanvasPointerDown(lx: number, ly: number, isTouch: boolean): void;
  onCanvasPointerMove(lx: number, ly: number): void;
}

declare global {
  interface Window {
    __arcade?: ArcadeAPI;
  }
}
