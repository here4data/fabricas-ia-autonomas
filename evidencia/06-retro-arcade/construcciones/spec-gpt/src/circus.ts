import { approach, banner, clamp, disc, line, text, wrap } from './core.ts'
import type { Effects, Game, Input, View } from './core.ts'

const PIVOT_Y = 540
const ARM = 57
const GRAVITY = 0.19
const ROW_Y = [101, 150, 199]
const COLORS = ['#fd5478', '#4acaff', '#ffeb9c']
type Phase = 'intro' | 'jugando' | 'transicion' | 'fin'
type Acrobat = { x: number; y: number; vx: number; vy: number; enVuelo: boolean }
type Balloon = { x: number; vivo: boolean }

function overlaps(x: number, y: number, balloon: Balloon, row: number) {
  const dx = wrap(x - balloon.x + 400, 800) - 400
  return (dx / 20) ** 2 + ((y - ROW_Y[row]) / 21) ** 2 <= 1
}

export function impulso(d: number, v: number) {
  const distance = clamp(d, 0, 1)
  return { vy: 10.7 + 3.45 * distance + 0.045 * clamp(v, 0, 21), angulo: 86 - 10 * distance }
}

export class Circus implements Game {
  private phase: Phase = 'jugando'
  private paused = false
  private score = 0
  private lives = 5
  private level = 1
  private pivot = 400
  private side = 1
  private bank = 1
  private flipCooldown = 0
  private delay = 0
  private transition: 'caida' | 'fila' = 'caida'
  private pendingRow = -1
  private shieldedBalloons = new Set<Balloon>()
  private cleared = new Set<number>()
  private flying = 0
  private people: Acrobat[] = []
  private rows = [10, 5, 2].map((puntos, i) => ({
    puntos, direccion: i === 1 ? -1 : 1,
    globos: Array.from({ length: 12 }, (_, j) => ({ x: 27 + 66 * j + 12 * i, vivo: true })),
  }))

  constructor(private effects: Effects) { this.serve() }

  private surface(offset: number, bank = this.side) { return PIVOT_Y - offset * bank * 0.24 }

  private serve() {
    this.flying = 0
    this.side = this.bank = 1
    this.flipCooldown = 0
    this.people = [
      { x: this.pivot + 55, y: 332, vx: 0, vy: 3, enVuelo: true },
      { x: this.pivot - 54, y: this.surface(-54) - 8, vx: 0, vy: 0, enVuelo: false },
    ]
  }

  estado() {
    return {
      fase: this.paused ? 'pausa' as const : this.phase, puntaje: this.score, vidas: this.lives,
      nivel: this.level, pivoteX: this.pivot, orientacion: this.side < 0 ? 'izq' as const : 'der' as const,
      acrobatas: this.people.map(a => ({ ...a })),
      filas: this.rows.map(row => ({ ...row, globos: row.globos.map(balloon => ({ ...balloon })) })),
    }
  }

  impulso = impulso
  pause(value: boolean) { this.paused = value }
  ended() { return this.phase === 'fin' }

  fixture(name: string, row = 0, i = 0) {
    const flyer = this.people[this.flying]
    if (name === 'recepcion') {
      const dx = this.side * 54
      Object.assign(flyer, { x: this.pivot + dx, y: this.surface(dx) - 10, vx: 0, vy: 5 })
    } else if (name === 'caida') {
      Object.assign(flyer, { x: this.pivot < 400 ? 775 : 25, y: 566, vx: 0, vy: 5 })
    } else if (name === 'globo' && this.rows[row]?.globos[i]) {
      Object.assign(flyer, { x: this.rows[row].globos[i].x, y: ROW_Y[row] + 22, vx: 0, vy: -6 })
    } else if (name === 'dejarUno' && this.rows[row]) {
      this.rows[row].globos.forEach((balloon, j) => { balloon.vivo = j === 0 })
    }
  }

  update(input: Input) {
    if (this.paused || this.ended()) return
    if (this.phase === 'transicion') {
      if (--this.delay > 0) return
      if (this.transition === 'caida') {
        this.shieldedBalloons.clear()
        this.serve()
      } else {
        const flyer = this.people[this.flying]
        for (const balloon of this.rows[this.pendingRow].globos) {
          balloon.vivo = true
          if (overlaps(flyer.x, flyer.y, balloon, this.pendingRow)) this.shieldedBalloons.add(balloon)
        }
        this.pendingRow = -1
      }
      this.phase = 'jugando'
      return
    }

    const oldPivot = this.pivot
    const horizontal = Number(input.held('der')) - Number(input.held('izq'))
    this.pivot = clamp(horizontal ? this.pivot + horizontal * 7 : input.paddle ?? this.pivot, ARM + 9, 800 - ARM - 9)
    this.flipCooldown = Math.max(0, this.flipCooldown - 1)
    if (input.pressed('giro') && this.flipCooldown === 0) {
      this.side *= -1
      this.flipCooldown = 16
      this.effects.sound('select')
    }
    this.bank = approach(this.bank, this.side, 0.24)
    const flyer = this.people[this.flying]
    const partner = this.people[1 - this.flying]
    partner.x = approach(partner.x + this.pivot - oldPivot, this.pivot - this.side * 54, 11)
    partner.y = this.surface(partner.x - this.pivot, this.bank) - 8

    const previousX = flyer.x
    const previousY = flyer.y
    flyer.vy += GRAVITY
    flyer.x += flyer.vx
    flyer.y += flyer.vy
    if (flyer.x < 8 || flyer.x > 792) {
      flyer.x = clamp(flyer.x, 8, 792)
      flyer.vx *= -1
    }
    if (flyer.y < 32 && flyer.vy < 0) {
      flyer.y = 32
      flyer.vy *= -0.65
    }

    this.rows.forEach((row, i) => {
      const speed = row.direccion * (0.75 + 0.28 * i + Math.min(this.level - 1, 8) * 0.20)
      let popped = false
      for (const balloon of row.globos) {
        if (this.shieldedBalloons.has(balloon) && !overlaps(previousX, previousY, balloon, i)) {
          this.shieldedBalloons.delete(balloon)
        }
        balloon.x = wrap(balloon.x + speed, 800)
        if (balloon.vivo && !this.shieldedBalloons.has(balloon) && overlaps(flyer.x, flyer.y, balloon, i)) {
          popped = true
          balloon.vivo = false
          this.score += row.puntos
          this.effects.record(this.score)
          this.effects.sound('pop')
        }
      }
      if (popped && row.globos.every(balloon => !balloon.vivo)) {
        this.pendingRow = i
        this.phase = 'transicion'
        this.transition = 'fila'
        this.delay = 34
        this.cleared.add(i)
        if (i === 0) this.lives = Math.min(9, this.lives + 1)
        if (this.cleared.size === 3) {
          this.cleared.clear()
          this.level++
        }
        this.effects.sound('reward')
      }
    })
    if (this.phase !== 'jugando' || flyer.vy <= 0) return

    const oldDistance = previousY + 8 - this.surface(previousX - this.pivot)
    const newDistance = flyer.y + 8 - this.surface(flyer.x - this.pivot)
    if (oldDistance <= 0 && newDistance >= 0) {
      const fraction = -oldDistance / (newDistance - oldDistance || 1)
      const dx = previousX + (flyer.x - previousX) * fraction - this.pivot
      if (dx * this.side >= 8 && Math.abs(dx) <= ARM + 5) {
        const launch = impulso(Math.abs(dx) / ARM, flyer.vy)
        flyer.x = this.pivot + dx
        flyer.y = this.surface(dx) - 8
        flyer.vx = flyer.vy = 0
        flyer.enVuelo = false
        partner.enVuelo = true
        partner.vy = -launch.vy
        partner.vx = -this.side * launch.vy / Math.tan(launch.angulo * Math.PI / 180)
        this.flying = 1 - this.flying
        this.side *= -1
        this.effects.sound('boing')
        return
      }
    }
    if (flyer.y + 8 >= 578) {
      this.lives--
      this.effects.sound('fall')
      this.phase = this.lives ? 'transicion' : 'fin'
      this.transition = 'caida'
      this.delay = 38
    }
  }

  render(ctx: CanvasRenderingContext2D, view: View) {
    const sky = ctx.createLinearGradient(0, 0, 0, 580)
    sky.addColorStop(0, '#16132e')
    sky.addColorStop(1, '#3b1841')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 800, 600)
    for (let i = 0; i < 12; i++) {
      const x = 67 * i
      ctx.fillStyle = i % 2 ? '#2b183c' : '#4a2048'
      ctx.beginPath()
      ctx.moveTo(400, 12)
      ctx.lineTo(x, 578)
      ctx.lineTo(x + 67, 578)
      ctx.fill()
    }
    ctx.fillStyle = '#20223d'
    ctx.fillRect(0, 578, 800, 22)
    for (let x = 0; x < 800; x += 40) {
      ctx.fillStyle = x % 80 ? '#843e5d' : '#d48172'
      ctx.fillRect(x, 578, 40, 5)
    }
    this.rows.forEach((row, i) => {
      for (const b of row.globos) {
        if (!b.vivo) continue
        for (const x of [b.x - 800, b.x, b.x + 800].filter(x => x > -15 && x < 815)) {
          const y = ROW_Y[i]
          line(ctx, '#c6a6c9', 1, { x, y: y + 9 }, { x: x - 2, y: y + 18 })
          disc(ctx, x + 1, y + 2, 13, '#211831')
          disc(ctx, x, y, 11.5, COLORS[i])
          ctx.fillStyle = '#fff0de'
          ctx.fillRect(x - 5, y - 6, 3, 5)
          ctx.fillStyle = COLORS[i]
          ctx.fillRect(x - 2, y + 10, 4, 4)
        }
      }
    })
    const x = this.pivot
    const bank = view.reducirMovimiento ? this.side : this.bank
    ctx.fillStyle = '#8d3c64'
    ctx.beginPath()
    ctx.moveTo(x, PIVOT_Y - 1)
    ctx.lineTo(x - 21, 578)
    ctx.lineTo(x + 21, 578)
    ctx.fill()
    const ends = [{ x: x - ARM, y: this.surface(-ARM, bank) }, { x: x + ARM, y: this.surface(ARM, bank) }]
    line(ctx, '#2b152d', 12, ...ends)
    line(ctx, '#ffa963', 7, ...ends)
    disc(ctx, x, PIVOT_Y, 5, '#fff2be')
    const free = ends[this.side > 0 ? 1 : 0]
    disc(ctx, free.x, free.y, 5, '#99ffe0')
    this.people.forEach((a, i) => drawAcrobat(ctx, a, i))
    ctx.fillStyle = '#140f28'
    ctx.fillRect(0, 0, 800, 49)
    text(ctx, `PUNTOS ${this.score}`, 24, 25, 21, '#fff1d1')
    text(ctx, `VIDAS ${this.lives}   NIVEL ${this.level}`, 400, 25, 21, '#ffd08d', 'center')
    text(ctx, 'A/D · ESPACIO', 776, 25, 17, '#b9f9e4', 'right')
    if (this.phase === 'transicion') {
      text(ctx, this.transition === 'caida' ? '¡FUERA DE LA TABLA!' : this.pendingRow === 0 ? '¡FILA ROJA COMPLETA!' : '¡FILA COMPLETA!',
        400, 354, 25, '#ffdfa4', 'center')
    }
    if (this.phase === 'fin') banner(ctx, 'FIN DE LA FUNCIÓN', `${this.score} puntos · Pulsa Reiniciar`)
    if (this.paused) banner(ctx, 'EN PAUSA', 'Pulsa Reanudar para seguir')
  }
}

const PIXELS = [
  '0000033333300000', '0000333333330000', '0000322222330000', '0000221221200000',
  '0000222222200000', '0000044444000000', '0110144444101100', '0111444444411100',
  '0000044444400000', '0000044444400000', '0000033333300000', '0000033003300000',
  '0000330000330000', '0003300000033000', '0011100000011100', '0011100000011100',
]

function drawAcrobat(ctx: CanvasRenderingContext2D, a: Acrobat, index: number) {
  const palette = index ? ['', '#211f3a', '#f4ac8d', '#a083fb', '#c9ffe7'] : ['', '#321d36', '#ffcd92', '#68e8c9', '#ff7995']
  const x = Math.round(a.x) - 8
  const y = Math.round(a.y) - 8
  PIXELS.forEach((row, j) => {
    for (let i = 0; i < 16; i++) {
      if (row[i] === '0') continue
      ctx.fillStyle = palette[Number(row[i])]
      ctx.fillRect(x + i, y + j, 1, 1)
    }
  })
}
