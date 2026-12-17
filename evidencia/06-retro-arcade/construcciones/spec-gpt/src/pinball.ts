import { approach, banner, clamp, disc, line, text } from './core.ts'
import type { Effects, Game, Input, Point, View } from './core.ts'

type Ball = Point & { vx: number; vy: number; r: number }
type Segment = { a: Point; b: Point }
type Phase = 'lanzamiento' | 'jugando' | 'fin'
const edge = (x: number, y: number, ex: number, ey: number): Segment => ({ a: { x, y }, b: { x: ex, y: ey } })
const WALLS = [
  edge(208, 459, 208, 142), edge(208, 142, 225, 85), edge(225, 85, 291, 46),
  edge(291, 46, 490, 46), edge(490, 46, 592, 174), edge(592, 174, 592, 470),
  edge(208, 459, 222, 490), edge(548, 238, 548, 450),
]
const RETURNS = [edge(222, 490, 305, 519), edge(592, 470, 455, 519)]
const RAMP = [edge(243, 299, 265, 225), edge(265, 225, 280, 171), edge(280, 171, 315, 128)]
const SLINGS = [
  { walls: [edge(235, 388, 292, 477), edge(292, 477, 240, 464), edge(240, 464, 235, 388)], direction: 1 },
  { walls: [edge(522, 388, 468, 477), edge(468, 477, 520, 464), edge(520, 464, 522, 388)], direction: -1 },
]
const LANES = [{ x: 328, y: 112 }, { x: 383, y: 112 }, { x: 454, y: 112 }]
const POSTS = [347, 418, 489].map(x => edge(x, 65, x, 83))
const BUMPERS = [{ x: 322, y: 218, r: 23 }, { x: 446, y: 213, r: 23 }, { x: 384, y: 291, r: 24 }]
const PIVOTS = [{ x: 305, y: 519 }, { x: 455, y: 519 }]
const START = { x: 570, y: 458 }
const REST = 0.34
const STRIKE = -0.68
const ARM = 64
const LIMIT = 26
const STEP = 0.25
const G = 0.25

function reflect(ball: Ball, nx: number, ny: number, depth: number, bounce: number, ux = 0, uy = 0) {
  ball.x += nx * (depth + 0.015)
  ball.y += ny * (depth + 0.015)
  const inward = (ball.vx - ux) * nx + (ball.vy - uy) * ny
  if (inward < 0) {
    ball.vx -= (1 + bounce) * inward * nx
    ball.vy -= (1 + bounce) * inward * ny
  }
}

function contact(ball: Ball, { a, b }: Segment, thickness = 0, bounce = 0.78, angular = 0) {
  const sx = b.x - a.x
  const sy = b.y - a.y
  const length2 = sx * sx + sy * sy
  const t = length2 > 0 ? clamp(((ball.x - a.x) * sx + (ball.y - a.y) * sy) / length2, 0, 1) : 0
  const dx = ball.x - a.x - t * sx
  const dy = ball.y - a.y - t * sy
  const radius = ball.r + thickness
  const dist = Math.hypot(dx, dy)
  if (dist >= radius) return false
  let nx = dist ? dx / dist : 0
  let ny = dist ? dy / dist : -1
  if (!dist && length2) {
    const length = Math.sqrt(length2)
    nx = -sy / length
    ny = sx / length
    if (ball.vx * nx + ball.vy * ny > 0) { nx *= -1; ny *= -1 }
  }
  reflect(ball, nx, ny, radius - dist, bounce, -angular * t * sy, angular * t * sx)
  return true
}

function flipper(index: number, angle: number): Segment {
  const a = PIVOTS[index]
  return { a, b: { x: a.x + ARM * Math.cos(angle), y: a.y + ARM * Math.sin(angle) } }
}

function cap(ball: Ball) {
  const speed = Math.hypot(ball.vx, ball.vy)
  if (speed > LIMIT) {
    ball.vx *= LIMIT / speed
    ball.vy *= LIMIT / speed
  }
}

export class Pinball implements Game {
  private phase: Phase = 'lanzamiento'
  private paused = false
  private score = 0
  private stock = 3
  private multi: 1 | 2 = 1
  private lanes = [false, false, false]
  private tiltTime = 0
  private tiltCooldown = 0
  private ticks = 0
  private ball: Ball = { ...START, vx: 0, vy: 0, r: 8 }
  private angles = [REST, Math.PI - REST]
  private charge = 0
  private charging = false
  private bumperWait = [0, 0, 0]
  private bumperTouch = [false, false, false]
  private slingWait = [0, 0]
  private abcPulse = 0

  constructor(private effects: Effects) {}

  estado() {
    return {
      fase: this.paused ? 'pausa' as const : this.tiltTime ? 'tilt' as const : this.phase,
      puntaje: this.score, bolas: this.stock, multiplicador: this.multi, carriles: [...this.lanes],
      tilt: this.tiltTime > 0, bola: { ...this.ball },
      flippers: { izq: this.angles[0], der: this.angles[1] }, carga: this.charge,
      bumpers: BUMPERS.map(b => ({ ...b })), tick: this.ticks,
    }
  }

  zonaLibre() { return { x: 507, y: 182 } }
  carrilesPos() { return LANES.map(p => ({ ...p })) }
  drenajePos() { return { x: 380, y: 570 } }

  colocarBola(x: number, y: number, vx: number, vy: number) {
    if (this.ended() || ![x, y, vx, vy].every(Number.isFinite)) return
    Object.assign(this.ball, { x, y, vx, vy })
    cap(this.ball)
    this.phase = 'jugando'
    this.charging = false
    this.charge = 0
  }

  pause(value: boolean) {
    this.paused = value
    if (value) {
      this.charge = 0
      this.charging = false
    }
  }

  ended() { return this.phase === 'fin' }

  private drain() {
    this.stock--
    this.multi = 1
    this.lanes.fill(false)
    this.abcPulse = 0
    this.bumperWait.fill(0)
    this.bumperTouch.fill(false)
    this.slingWait.fill(0)
    this.charge = 0
    this.charging = false
    this.angles = [REST, Math.PI - REST]
    this.effects.sound('fall')
    if (this.stock === 0) {
      this.phase = 'fin'
      this.tiltTime = 0
    } else {
      this.phase = 'lanzamiento'
      Object.assign(this.ball, { ...START, vx: 0, vy: 0 })
    }
  }

  update(input: Input) {
    if (this.paused || this.ended()) return
    this.ticks++
    if (this.tiltTime) this.tiltTime--
    if (this.tiltCooldown) this.tiltCooldown--
    if (this.abcPulse) this.abcPulse--
    if (input.pressed('tilt') && !this.tiltCooldown) {
      this.tiltTime = 120
      this.tiltCooldown = 300
      this.effects.sound('tilt')
    }
    const penalized = this.tiltTime > 0
    const targets = [
      !penalized && input.held('izq') ? STRIKE : REST,
      Math.PI - (!penalized && input.held('der') ? STRIKE : REST),
    ]
    if (this.phase === 'lanzamiento') {
      if (input.held('embolo')) {
        this.charging = true
        this.charge = Math.min(1, this.charge + 1 / 64)
      } else if (this.charging) {
        this.ball.vy = -(16.4 + 8.8 * this.charge)
        this.phase = 'jugando'
        this.charge = 0
        this.charging = false
        this.effects.sound('spring')
      }
    }
    this.bumperWait = this.bumperWait.map(n => Math.max(0, n - 1))
    this.slingWait = this.slingWait.map(n => Math.max(0, n - 1))

    for (let i = 0; i < 4; i++) {
      const angular = this.angles.map((angle, j) => {
        this.angles[j] = approach(angle, targets[j], STEP * 0.28)
        return (this.angles[j] - angle) / STEP
      })
      if (this.phase !== 'jugando') continue
      const ball = this.ball
      const oldX = ball.x
      const oldY = ball.y
      ball.x += ball.vx * STEP
      ball.y += (ball.vy + G * STEP / 2) * STEP
      ball.vy += G * STEP

      if (ball.y > 600 + ball.r) {
        this.drain()
        return
      }
      if (!penalized && ball.y < oldY) {
        LANES.forEach((lane, j) => {
          if (oldY < lane.y || ball.y >= lane.y) return
          const x = oldX + (ball.x - oldX) * (oldY - lane.y) / (oldY - ball.y)
          if (Math.abs(x - lane.x) <= 26) this.lanes[j] = true
        })
        if (this.lanes.every(Boolean)) {
          this.multi = 2
          this.lanes.fill(false)
          this.abcPulse = 50
          this.effects.sound('reward')
        }
      }
      for (const wall of WALLS) contact(ball, wall)
      for (const rail of RETURNS) contact(ball, rail, 4.5)
      for (const wall of RAMP) contact(ball, wall, 2, 0.87)
      for (const post of POSTS) contact(ball, post, 2)
      for (let j = 0; j < 2; j++) {
        contact(ball, flipper(j, this.angles[j]), 4.5, 0.72, penalized ? 0 : angular[j])
        const sling = SLINGS[j]
        const front = contact(ball, sling.walls[0], 1, 0.88)
        contact(ball, sling.walls[1], 1)
        contact(ball, sling.walls[2], 1)
        if (front && !this.slingWait[j]) {
          if (!penalized) {
            ball.vx += sling.direction * 3.4
            ball.vy -= 4.8
          }
          this.slingWait[j] = 12
          this.effects.sound('sling')
        }
      }
      BUMPERS.forEach((bumper, j) => {
        const dx = ball.x - bumper.x
        const dy = ball.y - bumper.y
        const dist = Math.hypot(dx, dy)
        const radius = ball.r + bumper.r
        if (dist >= radius) {
          if (dist > radius + 2) this.bumperTouch[j] = false
          return
        }
        const nx = dist ? dx / dist : 0
        const ny = dist ? dy / dist : -1
        reflect(ball, nx, ny, radius - dist, penalized ? 0 : 0.92)
        if (!this.bumperTouch[j] && !this.bumperWait[j]) {
          if (!penalized) {
            ball.vx += nx * 4.8
            ball.vy += ny * 4.8
            this.score += 100 * this.multi
            this.effects.record(this.score)
          }
          this.bumperWait[j] = 14
          this.effects.sound('bumper')
        }
        this.bumperTouch[j] = true
      })
      cap(ball)
    }
  }

  render(ctx: CanvasRenderingContext2D, view: View) {
    ctx.fillStyle = '#0b1026'
    ctx.fillRect(0, 0, 800, 600)
    for (let i = 0; i < 65; i++) {
      const x = (i * 173 + 31) % 800
      const y = (i * 79 + 41) % 600
      ctx.fillStyle = i % 5 ? '#283a63' : '#80bad7'
      ctx.fillRect(x, y, i % 5 ? 2 : 4, 2)
    }
    const field = ctx.createLinearGradient(220, 60, 590, 570)
    field.addColorStop(0, '#202856')
    field.addColorStop(0.62, '#16183d')
    field.addColorStop(1, '#34214c')
    ctx.fillStyle = field
    ctx.beginPath()
    ctx.moveTo(208, 459)
    for (const wall of WALLS.slice(0, 6)) ctx.lineTo(wall.b.x, wall.b.y)
    ctx.lineTo(455, 519)
    ctx.lineTo(456, 600)
    ctx.lineTo(304, 600)
    ctx.lineTo(305, 519)
    ctx.lineTo(222, 490)
    ctx.fill()

    disc(ctx, 382, 380, 53, '#242c57')
    disc(ctx, 382, 380, 45, '#323263')
    ctx.strokeStyle = '#6a4882'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(382, 380, 85, 20, -0.35, 0, Math.PI * 2)
    ctx.stroke()
    text(ctx, 'Ó R B I T A', 382, 380, 14, '#d8acd0', 'center')

    for (const wall of [...WALLS, ...RETURNS]) {
      line(ctx, '#443465', 8, wall.a, wall.b)
      line(ctx, '#69bbd9', 2, wall.a, wall.b)
    }
    line(ctx, '#2f5574', 30, RAMP[0].a, ...RAMP.map(w => w.b))
    for (const wall of RAMP) line(ctx, '#7ee6dc', 3, wall.a, wall.b)
    for (const post of POSTS) line(ctx, '#a2a5f3', 4, post.a, post.b)
    LANES.forEach((p, i) => {
      const lit = this.lanes[i] || this.abcPulse > 0
      disc(ctx, p.x, p.y, 17, lit ? '#9bffe0' : '#323866')
      text(ctx, 'ABC'[i], p.x, p.y + 1, 17, lit ? '#143141' : '#dedffd', 'center')
    })
    BUMPERS.forEach((p, i) => {
      const glow = this.bumperWait[i] > 5
      disc(ctx, p.x, p.y, p.r + 5, '#15132e')
      disc(ctx, p.x, p.y, p.r, glow && !view.reducirDestellos ? '#fff3bb' : '#f884b4')
      disc(ctx, p.x, p.y, p.r - 5, glow ? '#875081' : '#542c65')
      text(ctx, '100', p.x, p.y, 13, '#fff3e5', 'center')
    })
    SLINGS.forEach((sling, i) => {
      ctx.fillStyle = this.slingWait[i] ? '#b85490' : '#44274d'
      ctx.beginPath()
      ctx.moveTo(sling.walls[0].a.x, sling.walls[0].a.y)
      sling.walls.forEach(w => ctx.lineTo(w.b.x, w.b.y))
      ctx.fill()
      sling.walls.forEach(w => line(ctx, '#f697bb', 2, w.a, w.b))
    })
    this.angles.forEach((angle, i) => {
      const arm = flipper(i, angle)
      ctx.lineCap = 'round'
      line(ctx, '#212244', 15, arm.a, arm.b)
      line(ctx, '#ffbc83', 9, arm.a, arm.b)
      ctx.lineCap = 'butt'
      disc(ctx, arm.a.x, arm.a.y, 5, '#fff3cd')
    })
    ctx.fillStyle = '#323865'
    ctx.fillRect(557, 510, 26, 65)
    ctx.fillStyle = '#73e8ce'
    ctx.fillRect(561, 571 - 55 * this.charge, 18, 55 * this.charge)
    text(ctx, 'IMPULSO', 566, 587, 11, '#adf7f0', 'center')
    if (!this.ended()) {
      disc(ctx, this.ball.x, this.ball.y, this.ball.r, '#c7eafa')
      disc(ctx, this.ball.x - 2, this.ball.y - 3, 3.5, '#fff9ec')
    }
    text(ctx, 'RETRO SPACE', 20, 55, 16, '#a6d6fb')
    text(ctx, 'PINBALL', 20, 80, 26, '#ffe0ac')
    text(ctx, 'PUNTOS', 20, 153, 16, '#a6d6fb')
    text(ctx, `${this.score}`, 20, 184, 26, '#fff4db')
    text(ctx, 'BOLAS', 20, 254, 16, '#a6d6fb')
    for (let i = 0; i < this.stock; i++) disc(ctx, 29 + 24 * i, 283, 7, '#e0f9ff')
    text(ctx, `×${this.multi}`, 20, 349, 28, this.multi === 2 ? '#98ffe0' : '#e0e1f5')
    text(ctx, 'A+B+C → ×2', 20, 383, 14, '#a6d6fb')
    text(ctx, 'Z / M', 616, 157, 20, '#ffcd9e')
    text(ctx, 'FLIPPERS', 616, 180, 13, '#aec9ed')
    text(ctx, '↓ / ESPACIO', 616, 242, 19, '#ffcd9e')
    text(ctx, 'CARGA Y SUELTA', 616, 265, 13, '#aec9ed')
    text(ctx, 'T · TILT', 616, 327, 18, '#ffcd9e')
    if (this.tiltTime) text(ctx, 'TILT · SIN IMPULSO', 385, 570, 13, '#ffcf9a', 'center')
    if (this.ended()) banner(ctx, 'FIN DE PARTIDA', `${this.score} puntos · Pulsa Reiniciar`)
    if (this.paused) banner(ctx, 'EN PAUSA', 'Pulsa Reanudar para seguir')
  }
}
