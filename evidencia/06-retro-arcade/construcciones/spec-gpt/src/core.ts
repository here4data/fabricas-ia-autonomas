export const WIDTH = 800
export const HEIGHT = 600
export const STEP = 1000 / 60
export type Title = 'circo' | 'pinball' | 'tiro'
export type Point = { x: number; y: number }
export type Action = 'izq' | 'der' | 'giro' | 'embolo' | 'tilt'
export type Input = {
  held: (action: Action) => boolean
  pressed: (action: Action) => boolean
  paddle: number | null
}
export type Sound = 'select' | 'boing' | 'pop' | 'fall' | 'reward' | 'spring' | 'bumper' | 'sling' | 'tilt' | 'shot' | 'hit' | 'hoot'
export type Effects = {
  sound: (name: Sound) => void
  record: (score: number) => void
}
export type View = {
  reducirDestellos: boolean
  reducirMovimiento: boolean
}
export type Game = {
  update(input: Input): void
  render(ctx: CanvasRenderingContext2D, view: View): void
  pause(paused: boolean): void
  ended(): boolean
}

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export const wrap = (n: number, span: number) => ((n % span) + span) % span
export const approach = (n: number, target: number, delta: number) => n + clamp(target - n, -delta, delta)

export function random(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let n = Math.imul(s ^ (s >>> 15), s | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}

export class Clock {
  private remainder = 0
  tick = 0

  clear() { this.remainder = 0 }

  advance(ms: number, update: () => void) {
    if (!Number.isFinite(ms) || ms < 0) return
    const total = this.remainder + ms * 60 / 1000
    const ticks = Math.floor(total + 1e-9)
    this.remainder = Math.max(0, total - ticks)
    for (let i = 0; i < ticks; i++) {
      this.tick++
      update()
    }
  }
}

export class Controls {
  private sources = new Map<string, Action>()
  private edges = new Set<Action>()
  paddle: number | null = null

  begin(source: string, action: Action) {
    if (this.sources.has(source)) return
    if (![...this.sources.values()].includes(action)) this.edges.add(action)
    this.sources.set(source, action)
  }

  end(source: string) { this.sources.delete(source) }

  sample(): Input {
    const edges = this.edges
    const held = new Set(this.sources.values())
    const paddle = this.paddle
    this.edges = new Set()
    this.paddle = null
    return { held: a => held.has(a) || edges.has(a), pressed: a => edges.has(a), paddle }
  }

  clear() {
    this.sources.clear()
    this.edges.clear()
    this.paddle = null
  }
}

export function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = `700 ${size}px ui-monospace, Consolas, monospace`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(value, x, y)
}

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export function line(ctx: CanvasRenderingContext2D, color: string, width: number, ...points: Point[]) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y)
  ctx.stroke()
}

export function banner(ctx: CanvasRenderingContext2D, heading: string, detail: string) {
  ctx.fillStyle = '#0b1126ee'
  ctx.fillRect(143, 247, 514, 106)
  ctx.strokeStyle = '#8cf8df'
  ctx.lineWidth = 2
  ctx.strokeRect(143, 247, 514, 106)
  text(ctx, heading, 400, 280, 27, '#fff3d1', 'center')
  text(ctx, detail, 400, 321, 17, '#a9f5e8', 'center')
}
