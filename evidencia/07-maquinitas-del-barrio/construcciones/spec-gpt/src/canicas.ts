import { axis, clamp, DT, type Controls, type Emit, type Pair, type Player } from './core';

interface Piece { x: number; y: number; r: number; }
interface Body extends Piece { vx: number; vy: number; }
interface Marble extends Body { id: number; dorada: boolean; }
const line = 222;
const circle = { x: 160, y: 120, r: 80 };
const isOut = (b: Piece) => Math.hypot(b.x - circle.x, b.y - circle.y) > circle.r;
const speed = (b: Body) => Math.hypot(b.vx, b.vy);
const body = (x: number, y: number, r: number): Body => ({ x, y, r, vx: 0, vy: 0 });

function collide(a: Body, b: Piece, other: Body | null, inverseA: number, inverseB: number) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const overlap = a.r + b.r - distance;
  if (overlap <= 0) return 0;
  const nx = distance ? dx / distance : 1, ny = distance ? dy / distance : 0;
  const total = inverseA + inverseB;
  a.x -= nx * overlap * inverseA / total;
  a.y -= ny * overlap * inverseA / total;
  if (other) {
    other.x += nx * overlap * inverseB / total;
    other.y += ny * overlap * inverseB / total;
  }
  const closing = (a.vx - (other?.vx ?? 0)) * nx + (a.vy - (other?.vy ?? 0)) * ny;
  if (closing <= 0) return 0;
  const impulse = 2 * closing / total;
  a.vx -= nx * impulse * inverseA;
  a.vy -= ny * impulse * inverseA;
  if (other) {
    other.vx += nx * impulse * inverseB;
    other.vy += ny * impulse * inverseB;
  }
  return closing;
}

export class Canicas {
  readonly id = 'canicazo';
  ronda = 1;
  active: Player = 0;
  tiros: Pair<number> = [0, 0];
  scores: Pair<number> = [0, 0];
  fuerza = 0;
  angulo = -90;
  tirita = body(160, line, 5);
  canicas: Marble[] = [];
  tapitas: Piece[] = [];
  circulo = circle;
  state: 'apuntando' | 'cargando' | 'rodando' | 'ronda' | 'fin' = 'apuntando';
  banner = 0;
  notice = 0;
  private charge = 0;
  private soundAt = 0;
  age = 0;

  constructor(readonly count: number, private random: () => number, private emit: Emit) { this.setup(1, 0); }
  get phase() { return this.state; }
  get done() { return this.state === 'fin'; }
  estado() {
    return {
      ronda: this.ronda, turno: this.active + 1, tiros: [...this.tiros], puntaje: [...this.scores],
      fuerza: this.fuerza, angulo: this.angulo, tirita: { ...this.tirita },
      canicas: this.canicas.map(m => ({ ...m, fuera: isOut(m) })), tapitas: this.tapitas.map(t => ({ ...t })),
      circulo: { ...this.circulo }
    };
  }
  private setup(n: number, banner: number) {
    this.ronda = n;
    this.canicas = [];
    this.tapitas = [];
    const count = Math.min(14, 6 + 2 * (n - 1));
    const caps = clamp(Math.floor((n - 4) / 2) + 1, 0, 3);
    const basket: Piece[] = [];
    for (let i = 0; i < count + caps; i++) {
      const r = i < caps ? 6 : 4;
      let piece: Piece;
      do {
        const angle = this.random() * Math.PI * 2;
        const d = Math.sqrt(this.random()) * (80 - r);
        piece = { x: 160 + Math.cos(angle) * d, y: 120 + Math.sin(angle) * d, r };
      } while (basket.some(b => Math.hypot(b.x - piece.x, b.y - piece.y) < Math.max(10, r + b.r + 2)));
      basket.push(piece);
      if (i < caps) this.tapitas.push(piece);
      else this.canicas.push({ ...body(piece.x, piece.y, r), id: i - caps + 1, dorada: n >= 3 && i === caps });
    }
    const shots = Math.ceil(0.75 * count) + 2;
    this.tiros = [shots, this.count === 2 ? shots : 0];
    this.resetAim();
    this.banner = banner;
    if (banner) this.state = 'ronda';
  }
  private resetAim() {
    this.state = 'apuntando';
    this.tirita = body(160, line, 5);
    this.angulo = -90;
    this.charge = this.fuerza = 0;
  }
  cancelCharge() {
    if (this.state === 'cargando') {
      this.charge = this.fuerza = 0;
      this.state = 'apuntando';
    }
  }
  private shoot() {
    if (!this.tiros[this.active] || this.state === 'rodando' || this.done) return;
    this.tiros[this.active]--;
    const theta = this.angulo * Math.PI / 180;
    const v = 60 + 300 * this.fuerza;
    this.tirita.vx = Math.cos(theta) * v;
    this.tirita.vy = Math.sin(theta) * v;
    this.state = 'rodando';
    this.emit('tirar', this.tirita.x, this.tirita.y);
  }
  private physical() {
    const marbles = [this.tirita, ...this.canicas];
    const dt = DT / 4;
    let impact = 0;
    for (let sub = 0; sub < 4; sub++) {
      for (const b of marbles) {
        const v = speed(b);
        const decel = v ? Math.max(0, v - 120 * dt) / v : 0;
        b.x += b.vx * dt * (1 + decel) / 2;
        b.y += b.vy * dt * (1 + decel) / 2;
        b.vx *= decel;
        b.vy *= decel;
        if (b.x < 8 + b.r || b.x > 312 - b.r) {
          impact = Math.max(impact, Math.abs(b.vx));
          b.x = clamp(b.x, 8 + b.r, 312 - b.r);
          b.vx = (b.x < 160 ? 1 : -1) * Math.abs(b.vx) * 0.7;
        }
        if (b.y < 24 + b.r || b.y > 232 - b.r) {
          impact = Math.max(impact, Math.abs(b.vy));
          b.y = clamp(b.y, 24 + b.r, 232 - b.r);
          b.vy = (b.y < 120 ? 1 : -1) * Math.abs(b.vy) * 0.7;
        }
      }
      for (let i = 0; i < marbles.length; i++) {
        const a = marbles[i];
        const inverse = i === 0 ? 1 / 1.5 : 1;
        for (let j = i + 1; j < marbles.length; j++) {
          impact = Math.max(impact, collide(a, marbles[j], marbles[j], inverse, 1));
        }
        for (const c of this.tapitas) impact = Math.max(impact, collide(a, c, null, inverse, 0));
      }
    }
    if (impact > 15 && this.age >= this.soundAt) {
      this.soundAt = this.age + 4;
      this.emit('choque');
    }
    if (marbles.every(m => speed(m) < 2)) {
      for (const m of marbles) m.vx = m.vy = 0;
      this.settle();
    }
  }
  private settle() {
    const out = this.canicas.filter(isOut).sort((a, b) => a.id - b.id);
    out.forEach((m, i) => {
      this.scores[this.active] += (m.dorada ? 300 : 100) * (i + 1);
      this.emit('canica', m.x, m.y);
    });
    this.canicas = this.canicas.filter(m => !isOut(m));
    if (!isOut(this.tirita)) {
      this.scores[this.active] = Math.max(0, this.scores[this.active] - 50);
      this.notice = 90;
      this.emit('falta', this.tirita.x, this.tirita.y);
    }
    const other = this.active === 0 ? 1 : 0;
    if (!this.canicas.length) {
      for (const i of [0, 1] as const) this.scores[i] += 50 * this.tiros[i];
      if (this.count === 2) this.active = other;
      this.setup(this.ronda + 1, 42);
      this.emit('ronda', 160, 120);
    } else if (!this.tiros[0] && !this.tiros[1]) this.state = 'fin';
    else {
      if (this.tiros[other]) this.active = other;
      this.resetAim();
    }
  }
  step(input: Controls) {
    if (this.done) return;
    this.age++;
    if (this.notice) this.notice--;
    if (this.state === 'ronda') {
      if (!--this.banner) this.state = 'apuntando';
      return;
    }
    if (this.state === 'rodando') { this.physical(); return; }
    this.tirita.x = clamp(this.tirita.x + axis(input, this.active, 'izquierda', 'derecha') * 80 * DT, 20, 300);
    this.angulo = clamp(this.angulo + axis(input, this.active, 'arriba', 'abajo') * 90 * DT, -160, -20);
    if (this.state === 'apuntando' && input.press(this.active, 'A')) {
      this.charge = 0;
      this.fuerza = 0;
      this.state = 'cargando';
    }
    if (this.state === 'cargando') {
      if (input.release(this.active, 'A')) this.shoot();
      else {
        const cycle = ++this.charge % 120;
        this.fuerza = Math.min(cycle, 120 - cycle) / 60;
      }
    }
  }
  fixture(name: string, ...args: unknown[]) {
    if (name === 'tirar') {
      const [x, angle, power] = args.map(Number);
      this.resetAim();
      this.tirita.x = clamp(x, 20, 300);
      this.angulo = clamp(angle, -160, -20);
      this.fuerza = clamp(power, 0, 1);
      this.shoot();
    } else if (name === 'canicas' && Array.isArray(args[0])) {
      this.canicas = (args[0] as [number, number][]).map(([x, y], i) =>
        ({ ...body(x, y, 4), id: i + 1, dorada: this.ronda >= 3 && i === 0 }));
    } else if (name === 'ronda') this.setup(Number(args[0]), 0);
  }
}
