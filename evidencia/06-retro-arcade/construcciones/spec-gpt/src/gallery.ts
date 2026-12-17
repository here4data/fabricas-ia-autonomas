import { banner, clamp, disc, line, text } from './core.ts'
import type { Effects, Game, Point, View } from './core.ts'

type Phase = 'INTRO_COMPANION' | 'SPAWN' | 'FLYING' | 'HIT_FALL' | 'FLY_AWAY' | 'COMPANION_RETRIEVE'
  | 'COMPANION_SHRUG' | 'NEXT_WAVE' | 'LEVEL_RESULT' | 'NEXT_LEVEL' | 'GAME_OVER'
type Duck = Point & {
  id: number
  vivo: boolean
  estado: 'volando' | 'cayendo' | 'huyendo' | 'fuera'
  vx: number
  vy: number
}

const PHASE_COPY: Partial<Record<Phase, string>> = {
  INTRO_COMPANION: 'BRUMA VIGILA LA PRADERA',
  SPAWN: '¡SE ABRE LA OLEADA!',
  HIT_FALL: '¡PIEZA ABATIDA!',
  FLY_AWAY: '¡SE ESCAPAN!',
  COMPANION_RETRIEVE: 'BRUMA RECOGE LAS PIEZAS',
  COMPANION_SHRUG: 'BRUMA ULULA: «¡A LA PRÓXIMA!»',
  NEXT_WAVE: 'RECARGANDO…',
  NEXT_LEVEL: 'SIGUIENTE NIVEL',
}

export class Gallery implements Game {
  private phase: Phase = 'INTRO_COMPANION'
  private paused = false
  private level = 1
  private launched = 0
  private hits = 0
  private bullets = 3
  private score = 0
  private flash = 0
  private flashAt: Point = { x: 400, y: 260 }
  private aim: Point | null = null
  private aimLife = 0
  private shots: Point[] = []
  private ducks: Duck[] = []
  private wave = 0
  private nextId = 0
  private age = 0
  private timer = this.duration()
  private falling = 0
  private retrieved = false

  constructor(private effects: Effects, private rng: () => number) {}

  private get threshold() { return Math.min(9, this.level + 5) }
  private duration() { return Math.max(300, 600 - 30 * (this.level - 1)) }

  estado() {
    return {
      fase: this.phase, nivel: this.level, umbral: this.threshold, patosNivel: this.launched,
      aciertos: this.hits, balas: this.bullets, tiempoRestante: this.timer / 60, puntaje: this.score,
      destello: this.flash > 0,
      patos: this.ducks.map(({ id, x, y, vivo, estado }) => ({ id, x, y, vivo, estado })),
    }
  }

  pause(value: boolean) {
    this.paused = value
  }
  ended() { return this.phase === 'GAME_OVER' }
  aiming() { return !this.paused && this.phase === 'FLYING' }

  pointer(point: Point | null, touch = false) {
    this.aim = point
    this.aimLife = touch ? 36 : 0
  }

  disparar(x: number, y: number) {
    if (!this.aiming() || this.bullets === 0 || !Number.isFinite(x) || !Number.isFinite(y)) return
    this.bullets--
    this.shots.push({ x, y })
  }

  private go(phase: Phase) { this.phase = phase; this.age = 0 }

  private spawn() {
    const count = Math.min(this.wave % 3 === 2 ? 1 : 2, 10 - this.launched)
    this.bullets = 3
    this.timer = this.duration()
    this.retrieved = false
    this.falling = 0
    this.ducks = Array.from({ length: count }, (_, i) => {
      const dir = i === 0 ? 1 : -1
      return {
        id: ++this.nextId, x: i === 0 ? 61 : 739, y: 377 - 52 * i - 23 * this.rng(),
        vx: dir * (2.2 + this.rng()), vy: -1.9 - this.rng(), vivo: true, estado: 'volando',
      }
    })
    this.launched += count
    this.wave++
    this.go('SPAWN')
  }

  private finishFlight() {
    if (this.falling) this.go('HIT_FALL')
    else this.sendAway()
  }

  private sendAway() {
    for (const duck of this.ducks) {
      if (duck.estado !== 'volando') continue
      duck.estado = 'huyendo'
      duck.vy = -5.4
      duck.vx *= 0.42
    }
    this.go('FLY_AWAY')
  }

  private retrieve() {
    this.retrieved = true
    this.go('COMPANION_RETRIEVE')
    this.effects.sound('reward')
  }

  private resolveShot(shot: Point) {
    this.flash = 2
    this.flashAt = shot
    this.effects.sound('shot')
    for (const duck of this.ducks) {
      if (duck.estado !== 'volando' || ((shot.x - duck.x) / 27) ** 2 + ((shot.y - duck.y) / 17) ** 2 > 1) continue
      duck.vivo = false
      duck.estado = 'cayendo'
      duck.vy = 1
      duck.vx *= 0.36
      this.falling++
      this.hits++
      this.score += 100
      this.effects.record(this.score)
      this.effects.sound('hit')
      break
    }
  }

  private moveDucks() {
    for (const duck of this.ducks) {
      if (duck.estado === 'volando') {
        const speed = 1 + Math.min(0.95, (this.level - 1) * 0.09)
        if ((this.age + duck.id * 11) % 18 === 0) {
          duck.vx = clamp(duck.vx + (this.rng() - 0.5) * 3, -4.8, 4.8)
          duck.vy = clamp(duck.vy + (this.rng() - 0.5) * 4.5, -3.4, 3.4)
          if (Math.abs(duck.vx) < 1.2) duck.vx = (duck.vx >= 0 ? 1 : -1) * 1.2
        }
        duck.x += duck.vx * speed
        duck.y += duck.vy * speed
        if (duck.x < 33 || duck.x > 767) {
          duck.x = clamp(duck.x, 33, 767)
          duck.vx *= -1
        }
        if (duck.y < 84 || duck.y > 408) {
          duck.y = clamp(duck.y, 84, 408)
          duck.vy *= -1
        }
      } else if (duck.estado === 'cayendo') {
        duck.x += duck.vx
        duck.y += duck.vy
        duck.vy += 0.39
        if (duck.y > 512) duck.estado = 'fuera'
      } else if (duck.estado === 'huyendo') {
        duck.x = clamp(duck.x + duck.vx, 29, 771)
        duck.y += duck.vy
        if (duck.y < -30) {
          duck.estado = 'fuera'
          duck.vivo = false
        }
      }
    }
  }

  update() {
    if (this.paused || this.ended()) return
    this.age++
    if (this.flash) this.flash--
    if (this.aimLife && --this.aimLife === 0) this.aim = null
    switch (this.phase) {
      case 'INTRO_COMPANION':
        if (this.age === 64) this.effects.sound('hoot')
        if (this.age >= 132) this.spawn()
        break
      case 'SPAWN':
        this.moveDucks()
        if (this.age >= 22) this.go('FLYING')
        break
      case 'FLYING': {
        for (const shot of this.shots.splice(0)) this.resolveShot(shot)
        this.moveDucks()
        this.timer--
        if (this.bullets === 0 || this.timer === 0 || !this.ducks.some(d => d.estado === 'volando')) this.finishFlight()
        break
      }
      case 'HIT_FALL':
        this.moveDucks()
        if (this.ducks.every(d => d.estado !== 'cayendo')) this.retrieve()
        break
      case 'COMPANION_RETRIEVE':
        this.moveDucks()
        if (this.age >= 58) {
          if (this.ducks.some(d => d.estado === 'volando')) this.sendAway()
          else this.go('NEXT_WAVE')
        }
        break
      case 'FLY_AWAY':
        this.moveDucks()
        if (this.age >= 28 && this.ducks.every(d => d.estado === 'fuera')) {
          this.go('COMPANION_SHRUG')
          this.effects.sound('hoot')
        }
        break
      case 'COMPANION_SHRUG':
        if (this.age >= 55) this.go('NEXT_WAVE')
        break
      case 'NEXT_WAVE':
        if (this.age >= 24) {
          if (this.launched === 10) this.go('LEVEL_RESULT')
          else this.spawn()
        }
        break
      case 'LEVEL_RESULT':
        if (this.age >= 108) this.go(this.hits >= this.threshold ? 'NEXT_LEVEL' : 'GAME_OVER')
        break
      case 'NEXT_LEVEL':
        if (this.age === 1) {
          this.level++
          this.launched = this.hits = this.wave = 0
          this.bullets = 3
          this.timer = this.duration()
          this.ducks = []
          this.effects.sound('reward')
        }
        if (this.age >= 72) this.spawn()
        break
    }
  }

  render(ctx: CanvasRenderingContext2D, view: View) {
    const sky = ctx.createLinearGradient(0, 0, 0, 520)
    sky.addColorStop(0, '#24203c')
    sky.addColorStop(0.56, '#74405b')
    sky.addColorStop(1, '#e69879')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 800, 600)
    disc(ctx, 620, 252, 88, '#ffc18c')
    for (let y = 255; y < 340; y += 12) {
      const halfWidth = Math.sqrt(88 ** 2 - (y - 252) ** 2)
      ctx.fillStyle = '#d48b7f'
      ctx.fillRect(620 - halfWidth, y, halfWidth * 2, 2 + (y - 255) / 14)
    }
    ridge(ctx, '#714763', 402, 53)
    ridge(ctx, '#493954', 455, 40)
    ridge(ctx, '#263f4b', 490, 19)
    ctx.fillStyle = '#172d38'
    ctx.fillRect(0, 525, 800, 75)
    for (let i = 0; i < 30; i++) {
      const x = (i * 137) % 800
      const base = 538 + (i % 5) * 10
      const h = 13 + (i % 7) * 4
      line(ctx, i % 2 ? '#466657' : '#75836a', 2, { x, y: base }, { x: x - 6 + i % 13, y: base - h })
      if (i % 3 === 0) disc(ctx, x - 6 + i % 13, base - h, 3, '#d5a878')
    }
    for (let i = 0; i < 11; i++) {
      const x = i * 82 - 10
      if (i === 5) continue
      disc(ctx, x, 514, 35, '#233946')
      disc(ctx, x + 23, 521, 26, '#233946')
    }

    for (const duck of this.ducks) if (duck.estado !== 'fuera') drawDuck(ctx, duck, view.reducirMovimiento ? 0 : this.age)
    if (this.phase === 'INTRO_COMPANION') {
      const y = view.reducirMovimiento ? 493 :
        493 - Math.max(0, 46 - this.age) * 6 + Math.max(0, this.age - 107) * 3.8
      drawOwl(ctx, y, this.age < 57 ? 0 : this.age < 79 ? -5 : 5, false, false)
    }
    if (this.phase === 'COMPANION_RETRIEVE' || this.phase === 'COMPANION_SHRUG') {
      const y = view.reducirMovimiento ? 486 : 486 + Math.max(0, 12 - this.age) * 4
      drawOwl(ctx, y, 0, this.retrieved && this.phase === 'COMPANION_RETRIEVE', this.phase === 'COMPANION_SHRUG')
    }
    if (this.phase === 'INTRO_COMPANION' || this.phase === 'COMPANION_RETRIEVE' || this.phase === 'COMPANION_SHRUG') {
      disc(ctx, 373, 540, 27, '#223f46')
      disc(ctx, 426, 539, 30, '#223f46')
      disc(ctx, 400, 549, 30, '#294a4c')
    }

    ctx.fillStyle = '#18192f'
    ctx.fillRect(0, 0, 800, 61)
    text(ctx, `PUNTOS ${this.score}`, 20, 20, 20, '#ffebc6')
    text(ctx, `NIVEL ${this.level} · META ${this.threshold}/10`, 20, 43, 16, '#e9afbe')
    text(ctx, `ACIERTOS ${this.hits}/10`, 400, 20, 20, '#ffebc6', 'center')
    text(ctx, `AVES LANZADAS ${this.launched}/10`, 400, 43, 15, '#e9afbe', 'center')
    text(ctx, `TIEMPO ${Math.ceil(this.timer / 60)} s`, 780, 20, 19, '#ffebc6', 'right')
    text(ctx, `BALAS ${this.bullets}/3`, 780, 43, 16, '#e9afbe', 'right')
    const message = PHASE_COPY[this.phase]
    if (message) {
      ctx.fillStyle = '#162332ed'
      ctx.fillRect(133, 548, 534, 35)
      text(ctx, this.phase === 'NEXT_LEVEL' ? `${message} · META ${this.threshold}/10` : message, 400, 565, 20, '#ffe3a9', 'center')
    }
    if (this.phase === 'LEVEL_RESULT') {
      banner(ctx, `${this.hits}/10 · ${this.hits >= this.threshold ? 'NIVEL SUPERADO' : 'META NO ALCANZADA'}`, `Se necesitan ${this.threshold} aciertos`)
    }
    if (this.ended()) banner(ctx, 'FIN DE LA GALERÍA', `${this.score} puntos · Pulsa Reiniciar`)
    if (this.flash && !this.paused) {
      ctx.fillStyle = view.reducirDestellos ? '#ffe1a846' : '#fff'
      if (view.reducirDestellos) disc(ctx, this.flashAt.x, this.flashAt.y, 25, '#ffe1a846')
      else ctx.fillRect(0, 0, 800, 600)
    }
    const target = this.aim ?? (this.flash && !this.paused ? this.flashAt : null)
    if (target && (this.aiming() || (this.flash && !this.paused))) reticle(ctx, target)
    if (this.paused) banner(ctx, 'EN PAUSA', 'Pulsa Reanudar para seguir')
  }
}

function ridge(ctx: CanvasRenderingContext2D, color: string, y: number, height: number) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, y)
  for (let x = 0; x <= 800; x += 24) ctx.lineTo(x, y - height * (0.5 + 0.3 * Math.sin(x / 59) + 0.2 * Math.cos(x / 26)))
  ctx.lineTo(800, 600)
  ctx.lineTo(0, 600)
  ctx.fill()
}

function drawDuck(ctx: CanvasRenderingContext2D, d: Duck, time: number) {
  ctx.save()
  ctx.translate(d.x, d.y)
  if (d.estado === 'cayendo') ctx.rotate(d.y / 17)
  else if (d.estado === 'huyendo') ctx.rotate(d.vx < 0 ? 1 : -1)
  ctx.scale(d.vx < 0 ? -1 : 1, 1)
  ctx.fillStyle = '#3a233e'
  ctx.fillRect(-27, -3, 12, 7)
  disc(ctx, -6, 3, 16, '#3a233e')
  disc(ctx, -5, 2, 13, '#cc8f8e')
  ctx.fillStyle = '#ffc183'
  ctx.fillRect(15, -9, 12, 5)
  disc(ctx, 11, -7, 10, '#254454')
  disc(ctx, 11, -7, 8, '#7cd1ba')
  disc(ctx, 14, -9, 2, '#171c30')
  const wing = Math.trunc((time + 3 * d.id) / 5) % 2
  ctx.fillStyle = '#f7ca9a'
  ctx.beginPath()
  ctx.moveTo(3, 0)
  ctx.lineTo(-14, wing ? 12 : -17)
  ctx.lineTo(-18, -4)
  ctx.lineTo(-13, 7)
  ctx.fill()
  disc(ctx, -4, 4, 2.5, '#794f65')
  ctx.restore()
}

function drawOwl(ctx: CanvasRenderingContext2D, y: number, look: number, retrieve: boolean, shrug: boolean) {
  disc(ctx, 400, y + 9, 29, '#382b3d')
  disc(ctx, 400, y + 7, 26, '#c48a54')
  disc(ctx, 374, y + (shrug ? -9 : 9), 11, '#926953')
  disc(ctx, 426, y + (shrug ? -9 : 9), 11, '#926953')
  disc(ctx, 400, y - 14, 25, '#6d4a4a')
  disc(ctx, 400, y - 15, 22, '#e9b273')
  for (const x of [390, 410]) {
    disc(ctx, x, y - 14, 9, '#704e4d')
    disc(ctx, x, y - 14, 6.5, '#fff3bd')
    disc(ctx, x + look * 0.52, y - 14, 3, '#29424a')
  }
  ctx.fillStyle = '#fff0a5'
  ctx.beginPath()
  ctx.moveTo(395, y - 6)
  ctx.lineTo(405, y - 6)
  ctx.lineTo(400, y + 3)
  ctx.fill()
  disc(ctx, 400, y + 17, 7, '#926953')
  disc(ctx, 400, y + 17, 3, '#f9d297')
  if (retrieve) drawDuck(ctx, { x: 429, y: y + 24, vx: 0, vy: 0, vivo: false, estado: 'volando', id: 0 }, 0)
}

function reticle(ctx: CanvasRenderingContext2D, { x, y }: Point) {
  for (const [color, width] of [['#251f37', 5], ['#ffe2a2', 2]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(x, y, 13, 0, Math.PI * 2)
    ctx.stroke()
    line(ctx, color, width, { x: x - 22, y }, { x: x - 8, y })
    line(ctx, color, width, { x: x + 8, y }, { x: x + 22, y })
    line(ctx, color, width, { x, y: y - 22 }, { x, y: y - 8 })
    line(ctx, color, width, { x, y: y + 8 }, { x, y: y + 22 })
  }
}
