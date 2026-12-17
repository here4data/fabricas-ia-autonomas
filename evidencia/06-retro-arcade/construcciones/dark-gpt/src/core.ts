export type GameId = 'circo' | 'pinball' | 'tiro';
export type Action = 'left' | 'right' | 'flip' | 'plunger' | 'tilt';
export type Point = { x: number; y: number };
export type Sound = 'select' | 'bounce' | 'pop' | 'miss' | 'reward' | 'launch' | 'flip' |
  'bumper' | 'shot' | 'hit' | 'owl';
export type View = { reducedFlash: boolean; reducedMotion: boolean; tick: number };
export const W = 800;
export const H = 600;
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export interface Game {
  readonly id: GameId;
  score: number;
  readonly over: boolean;
  setPaused(paused: boolean): void;
  update(input: Input): void;
  render(ctx: CanvasRenderingContext2D, view: View): void;
}

export class Input {
  private held = new Map<string, Action>();
  private pressed = new Set<Action>();
  private released = new Set<Action>();
  pointer: Point | null = null;

  down(source: string, action: Action) {
    if (this.held.has(source)) return;
    if (!this.isHeld(action)) this.pressed.add(action);
    this.held.set(source, action);
  }
  up(source: string) {
    const action = this.held.get(source);
    if (!action) return;
    this.held.delete(source);
    if (!this.isHeld(action)) this.released.add(action);
  }
  tap(action: Action) { this.pressed.add(action); }
  private isHeld(action: Action) {
    for (const held of this.held.values()) if (held === action) return true;
    return false;
  }
  active(action: Action) { return this.pressed.has(action) || this.isHeld(action); }
  started(action: Action) { return this.pressed.has(action); }
  ended(action: Action) { return this.released.has(action) && !this.isHeld(action); }
  finish() {
    this.pressed.clear();
    this.released.clear();
    this.pointer = null;
  }
  clear() {
    this.held.clear();
    this.finish();
  }
}

export class FixedClock {
  private units = 0;
  tick = 0;

  step(ms: number, update: () => void) {
    if (!Number.isFinite(ms) || ms < 0) return;
    this.units += ms * 60;
    const count = Math.floor((this.units + 1e-8) / 1000);
    this.units -= count * 1000;
    for (let i = 0; i < count; i++) {
      this.tick++;
      update();
    }
  }
  resetRemainder() { this.units = 0; }
}

export function randomFrom(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number,
  size = 20, color = '#f9f4ed', align: CanvasTextAlign = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ui-monospace, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function line(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string, width = 1) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function polygon(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function gradient(ctx: CanvasRenderingContext2D, top: string, bottom: string, y = 600) {
  const fill = ctx.createLinearGradient(0, 0, 0, y);
  fill.addColorStop(0, top);
  fill.addColorStop(1, bottom);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, W, H);
}

export function hud(ctx: CanvasRenderingContext2D, cells: readonly [string, string, string?][]) {
  ctx.fillStyle = '#100f21';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = '#423756';
  ctx.fillRect(0, 63, W, 1);
  const width = W / cells.length;
  cells.forEach(([label, value, color], i) => {
    const x = (i + 0.5) * width;
    text(ctx, label, x, 18, 14, '#c5b8d5', 'center');
    text(ctx, value, x, 43, 26, color ?? '#fff3de', 'center', 800);
  });
}

export function overlay(ctx: CanvasRenderingContext2D, tag: string, title: string, note: string, color: string) {
  ctx.fillStyle = '#100c21a8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#160f28';
  ctx.fillRect(104, 221, 592, 158);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(104, 221, 592, 158);
  text(ctx, tag, 400, 250, 16, color, 'center');
  text(ctx, title, 400, 300, 41, '#fff3de', 'center', 900);
  text(ctx, note, 400, 349, 17, '#e3d6ec', 'center');
}
