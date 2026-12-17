import { clamp, circle, gradient, hud, line, overlay, polygon, text, type Game,
  type Input, type Point, type Sound, type View } from './core.ts';

type Phase = 'lanzamiento' | 'jugando' | 'tilt' | 'pausa' | 'fin';
type Ball = Point & { vx: number; vy: number; r: number };
type Segment = { a: Point; b: Point; sling?: number };
type Flipper = { pivot: Point; angle: number; mirror: number; omega: number };
const radius = 9;
const limit = 25;
const substeps = 4;
const g = 0.25;
const drain = { x: 400, y: 565 };
const launcher = { x: 670, y: 516 };
const lanes = [{ x: 325, y: 157 }, { x: 400, y: 157 }, { x: 475, y: 157 }];
const bumpers = [{ x: 294, y: 243, r: 27 }, { x: 400, y: 295, r: 30 }, { x: 506, y: 243, r: 27 }];
const walls: Segment[] = [];

function rail(points: number[][], sling?: number) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    walls.push({ a: { x: ax, y: ay }, b: { x: bx, y: by }, sling });
  }
}
rail([[305, 516], [248, 498], [129, 424], [102, 370], [102, 210], [145, 123],
  [226, 85], [573, 85], [635, 108], [697, 176], [697, 550], [641, 550], [641, 253]]);
rail([[641, 417], [554, 490], [495, 516]]);
rail([[180, 328], [254, 431], [178, 404], [180, 328]], 0);
rail([[586, 328], [514, 431], [589, 404], [586, 328]], 1);
for (const x of [287, 362, 438, 513]) rail([[x, 128], [x, 177]]);

export function resolveSegment(ball: Ball, a: Point, b: Point, thickness: number, restitution: number,
  omega = 0, boost = 0) {
  const sx = b.x - a.x;
  const sy = b.y - a.y;
  const length2 = sx * sx + sy * sy;
  const fraction = length2 ? clamp(((ball.x - a.x) * sx + (ball.y - a.y) * sy) / length2, 0, 1) : 0;
  const rx = sx * fraction, ry = sy * fraction;
  const dx = ball.x - a.x - rx, dy = ball.y - a.y - ry;
  const distance = Math.hypot(dx, dy), minimum = ball.r + thickness;
  if (distance >= minimum) return false;
  const contactVX = -omega * ry, contactVY = omega * rx;
  const vx = ball.vx - contactVX, vy = ball.vy - contactVY;
  const relativeSpeed = Math.hypot(vx, vy);
  const edgeLength = Math.sqrt(length2);
  const nx = distance > 1e-8 ? dx / distance : relativeSpeed > 1e-8 ? -vx / relativeSpeed : edgeLength ? -sy / edgeLength : 0;
  const ny = distance > 1e-8 ? dy / distance : relativeSpeed > 1e-8 ? -vy / relativeSpeed : edgeLength ? sx / edgeLength : -1;
  const correction = minimum - distance + 0.01;
  ball.x += nx * correction;
  ball.y += ny * correction;
  const approach = vx * nx + vy * ny;
  if (approach >= 0) return false;
  const impulse = -(1 + restitution) * approach + boost;
  ball.vx += impulse * nx;
  ball.vy += impulse * ny;
  return true;
}

export class Pinball implements Game {
  readonly id = 'pinball';
  score = 0;
  private phase: Phase = 'lanzamiento';
  private prior: Phase = 'lanzamiento';
  private balls = 3;
  private multiplier: 1 | 2 = 1;
  private laneLights: [boolean, boolean, boolean] = [false, false, false];
  private laneCelebrate = 0;
  private tiltTime = 0;
  private tiltCooldown = 0;
  private inLane = true;
  private ball: Ball = { ...launcher, vx: 0, vy: 0, r: radius };
  private flippers: Flipper[] = [
    { pivot: { x: 305, y: 516 }, angle: 0.40, mirror: 1, omega: 0 },
    { pivot: { x: 495, y: 516 }, angle: Math.PI - 0.40, mirror: -1, omega: 0 },
  ];
  private bumperTimers = [0, 0, 0];
  private slingTimers = [0, 0];
  private trail: Point[] = [];
  private charge = 0;
  private ticks = 0;

  constructor(private readonly sound: (name: Sound) => void) {}
  get over() { return this.phase === 'fin'; }

  setPaused(paused: boolean) {
    if (paused && this.phase !== 'pausa' && !this.over) {
      this.prior = this.phase;
      this.phase = 'pausa';
    } else if (!paused && this.phase === 'pausa') this.phase = this.prior;
  }

  estado = () => ({
    fase: this.phase, puntaje: this.score, bolas: this.balls, multiplicador: this.multiplier,
    carriles: [...this.laneLights], tilt: this.tiltTime, bola: { ...this.ball },
    flippers: { izq: this.flippers[0].angle, der: this.flippers[1].angle },
    carga: this.charge, bumpers: bumpers.map((b) => ({ ...b })), tick: this.ticks,
  });
  zonaLibre = () => ({ x: 414, y: 346 });
  carrilesPos = () => lanes.map((lane) => ({ ...lane }));
  drenajePos = () => ({ ...drain });
  colocarBola = (x: number, y: number, vx: number, vy: number) => {
    if (this.over || this.phase === 'pausa' || ![x, y, vx, vy].every(Number.isFinite)) return;
    this.ball = { x, y, vx, vy, r: radius };
    this.trail.length = 0;
    this.inLane = false;
    if (this.phase !== 'tilt') this.phase = 'jugando';
    this.charge = 0;
  };

  private tip(f: Flipper) {
    return { x: f.pivot.x + 82 * Math.cos(f.angle), y: f.pivot.y + 82 * Math.sin(f.angle) };
  }

  update(input: Input) {
    if (this.over || this.phase === 'pausa') return;
    this.ticks++;
    if (this.tiltCooldown > 0) this.tiltCooldown--;
    if (this.tiltTime && --this.tiltTime === 0) this.phase = this.inLane ? 'lanzamiento' : 'jugando';
    if (this.laneCelebrate > 0) this.laneCelebrate--;
    if (input.started('tilt') && !this.tiltCooldown) {
      this.tiltCooldown = 300;
      this.tiltTime = 120;
      this.charge = 0;
      this.phase = 'tilt';
      this.sound('miss');
    }
    this.bumperTimers = this.bumperTimers.map((n) => Math.max(0, n - 1));
    this.slingTimers = this.slingTimers.map((n) => Math.max(0, n - 1));

    this.flippers.forEach((f, i) => {
      const active = !this.tiltTime && input.active(i === 0 ? 'left' : 'right');
      const target = (i === 0 ? 0 : Math.PI) + f.mirror * (active ? -0.65 : 0.40);
      f.omega = clamp(target - f.angle, -0.21, 0.21);
      if (active && input.started(i === 0 ? 'left' : 'right')) this.sound('flip');
    });

    if (this.phase === 'lanzamiento' && !this.tiltTime) {
      if (input.active('plunger')) this.charge = Math.min(1, this.charge + 1 / 55);
      if (input.ended('plunger') && this.charge > 0) {
        this.ball.vy = -(15 + 9 * this.charge);
        this.phase = 'jugando';
        this.inLane = false;
        this.charge = 0;
        this.sound('launch');
      } else if (!input.active('plunger')) this.charge = 0;
    }

    for (let i = 0; i < substeps; i++) {
      this.flippers.forEach((f) => { f.angle += f.omega / substeps; });
      if (!this.inLane) this.integrate();
      if (this.ball.y > 588) {
        this.loseBall();
        return;
      }
    }
    if (!this.inLane) {
      this.trail.push({ x: this.ball.x, y: this.ball.y });
      if (this.trail.length > 6) this.trail.shift();
    }
  }

  private integrate() {
    const b = this.ball;
    const prevX = b.x, prevY = b.y;
    b.vy += g / substeps;
    this.limitVelocity();
    b.x += b.vx / substeps;
    b.y += b.vy / substeps;
    if (!this.tiltTime) {
      for (let i = 0; i < lanes.length; i++) {
        const lane = lanes[i];
        if (prevY < lane.y || b.y >= lane.y) continue;
        const crossing = prevX + (b.x - prevX) * ((prevY - lane.y) / (prevY - b.y));
        if (Math.abs(crossing - lane.x) < 27 && !this.laneLights[i]) {
          this.laneLights[i] = true;
          this.sound('pop');
          if (this.laneLights.every(Boolean)) {
            this.laneLights.fill(false);
            this.multiplier = 2;
            this.laneCelebrate = 62;
            this.sound('reward');
          }
        }
      }
    }
    for (const wall of walls) {
      const sling = wall.sling;
      const kick = sling !== undefined && this.slingTimers[sling] === 0;
      if (resolveSegment(b, wall.a, wall.b, 3, 0.83, 0, kick ? 6 : 0) && kick) {
        this.slingTimers[sling] = 15;
        this.sound('bounce');
      }
    }
    for (const f of this.flippers) {
      if (resolveSegment(b, f.pivot, this.tip(f), 7, 0.72, this.tiltTime ? 0 : f.omega)) this.sound('bounce');
    }
    bumpers.forEach((bumper, i) => this.bumperContact(b, bumper, i));
    this.limitVelocity();
  }

  private limitVelocity() {
    const speed = Math.hypot(this.ball.vx, this.ball.vy);
    if (speed > limit) {
      this.ball.vx *= limit / speed;
      this.ball.vy *= limit / speed;
    }
  }

  private bumperContact(b: Ball, bumper: typeof bumpers[number], i: number) {
    const dx = b.x - bumper.x, dy = b.y - bumper.y;
    const distance = Math.hypot(dx, dy), minimum = b.r + bumper.r;
    if (distance >= minimum) return;
    const speed = Math.hypot(b.vx, b.vy);
    const nx = distance > 1e-8 ? dx / distance : speed ? -b.vx / speed : 0;
    const ny = distance > 1e-8 ? dy / distance : speed ? -b.vy / speed : -1;
    b.x = bumper.x + nx * (minimum + 0.01);
    b.y = bumper.y + ny * (minimum + 0.01);
    const incoming = b.vx * nx + b.vy * ny;
    if (this.tiltTime) {
      // Disarmed bumpers remain solid but absorb the normal impact instead of kicking.
      const impact = Math.min(0, incoming);
      b.vx -= nx * impact;
      b.vy -= ny * impact;
      return;
    }
    let impulse = Math.max(0, -1.78 * incoming);
    if (!this.bumperTimers[i]) {
      this.bumperTimers[i] = 20;
      this.score += 100 * this.multiplier;
      impulse = Math.max(7 - incoming, impulse + 4);
      this.sound('bumper');
    }
    b.vx += nx * impulse;
    b.vy += ny * impulse;
  }

  private loseBall() {
    this.balls--;
    this.multiplier = 1;
    this.laneLights.fill(false);
    this.laneCelebrate = 0;
    this.bumperTimers.fill(0);
    this.slingTimers.fill(0);
    this.trail.length = 0;
    this.charge = 0;
    this.sound('miss');
    if (!this.balls) {
      this.phase = 'fin';
      return;
    }
    this.inLane = true;
    this.phase = this.tiltTime ? 'tilt' : 'lanzamiento';
    this.ball = { ...launcher, vx: 0, vy: 0, r: radius };
    this.flippers.forEach((f, i) => { f.angle = i === 0 ? 0.40 : Math.PI - 0.40; f.omega = 0; });
  }

  render(ctx: CanvasRenderingContext2D, view: View) {
    gradient(ctx, '#14243d', '#161527');
    const field = ctx.createRadialGradient(400, 290, 40, 400, 290, 440);
    field.addColorStop(0, '#27435b');
    field.addColorStop(1, '#14172c');
    ctx.fillStyle = field;
    ctx.fillRect(80, 65, 640, 535);
    for (let i = 0; i < 95; i++) {
      const x = 25 + ((i * 193) % 754), y = 79 + ((i * 103) % 500);
      ctx.fillStyle = i % 7 ? '#b1c8ee47' : '#9ee8f5a1';
      ctx.fillRect(x, y, i % 7 ? 1 : 3, i % 7 ? 1 : 3);
    }
    ctx.save();
    ctx.translate(399, 411);
    ctx.rotate(-0.25);
    ctx.strokeStyle = '#426277';
    for (const r of [45, 59, 76]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    circle(ctx, 0, 0, 36, '#172238');
    circle(ctx, -5, -4, 31, '#2b4a61');
    line(ctx, [{ x: -67, y: 0 }, { x: 64, y: 0 }], '#6b9eb6', 2);
    ctx.restore();
    text(ctx, 'OBSERVATORIO', 400, 465, 13, '#91aebf', 'center');
    for (const wall of walls) {
      line(ctx, [wall.a, wall.b], '#101126', 10);
      line(ctx, [wall.a, wall.b], wall.sling === undefined ? '#74aac3' :
        this.slingTimers[wall.sling] ? '#ffd0aa' : '#dc8297', 5);
    }
    lanes.forEach(({ x, y }, i) => {
      const lit = this.laneLights[i] || this.laneCelebrate > 0;
      ctx.fillStyle = lit ? '#f5cb91' : '#243c52';
      ctx.fillRect(x - 19, y - 32, 38, 64);
      text(ctx, 'ABC'[i], x, y, 22, lit ? '#241b30' : '#b5dae9', 'center');
    });
    bumpers.forEach(({ x, y, r }, i) => {
      const active = this.bumperTimers[i] > 14;
      circle(ctx, x + 3, y + 4, r + 2, '#0f172a');
      circle(ctx, x, y, r, active ? '#f6bc89' : '#72c7c9');
      circle(ctx, x, y, r - 6, active && !view.reducedFlash ? '#ffead7' : '#24455c');
      polygon(ctx, [{ x, y: y - 13 }, { x: x + 11, y: y + 8 }, { x: x - 11, y: y + 8 }],
        active ? '#ffdfae' : '#81e1d3');
    });
    for (const f of this.flippers) {
      const points = [f.pivot, this.tip(f)];
      ctx.lineCap = 'round';
      line(ctx, points, '#211329', 18);
      line(ctx, points, '#f19a99', 12);
      circle(ctx, f.pivot.x, f.pivot.y, 5, '#fff0cc');
      ctx.lineCap = 'butt';
    }
    text(ctx, '↓', 670, 482, 22, '#c0d0e7', 'center');
    ctx.fillStyle = '#101027';
    ctx.fillRect(650, 552, 41, 28);
    ctx.fillStyle = '#f9cd89';
    ctx.fillRect(655, 556, 31 * this.charge, 5);
    for (let y = 567; y <= 576; y += 3) {
      line(ctx, [{ x: 659, y }, { x: 682, y: y + 2 }], '#73b7cc', 1);
    }
    if (!this.over) {
      if (!view.reducedMotion && Math.hypot(this.ball.vx, this.ball.vy) > 9) {
        this.trail.forEach(({ x, y }, i) => circle(ctx, x, y, 1 + i * 0.53, '#b6e3ec42'));
      }
      circle(ctx, this.ball.x, this.ball.y, this.ball.r + 1, '#11192b');
      circle(ctx, this.ball.x, this.ball.y, this.ball.r, '#c1d9e8');
      circle(ctx, this.ball.x - 3, this.ball.y - 3, 3.5, '#fff7dc');
    }
    hud(ctx, [['PUNTOS', String(this.score).padStart(6, '0')], ['BOLAS', String(this.balls), '#96eddb'],
      ['MULTIPLICADOR', `×${this.multiplier}`, '#ffce93'], ['SECTOR', 'A · B · C']]);
    if (this.phase === 'lanzamiento') text(ctx, 'MANTÉN ↓ O ESPACIO · SUELTA PARA LANZAR', 382, 573, 15, '#c3e8f4', 'center');
    if (this.tiltTime && !this.over) text(ctx, 'TILT · MANDOS BLOQUEADOS', 400, 368, 23, '#ffb8a1', 'center');
    if (this.phase === 'pausa') overlay(ctx, 'SECTOR 02', 'En pausa', 'Pulsa Reanudar para volver a la mesa.', '#98e4df');
    if (this.over) overlay(ctx, 'PINBALL · FIN DE PARTIDA', 'Órbita cerrada', 'Reinicia para lanzar tres bolas nuevas.', '#98e4df');
  }
}
