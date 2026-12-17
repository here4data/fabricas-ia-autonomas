import { axis, clamp, DT, type Controls, type Emit, type Pair, type Player } from './core';

const colors = ['rojo', 'azul', 'amarillo'] as const;
type Color = typeof colors[number];
interface Balloon {
  id: number; x: number; y: number; origin: number; age: number; speed: number;
  color: Color; pesado: boolean; impactos: number; still: number; touching: boolean;
}
interface Streak { count: number; color: Color | null; same: number; }
const fresh = (): Streak => ({ count: 0, color: null, same: 0 });

export class Acro {
  readonly id = 'acropop';
  oleada = 1;
  reventados = 0;
  publico = 10;
  vidas: Pair<number>;
  scores: Pair<number> = [0, 0];
  active: Player = 0;
  lona = { x: 160, ancho: 48 };
  acrobata = { x: 160, y: 216, vx: 0, vy: 0, enLona: true };
  globos: Balloon[] = [];
  nubes: { x: number; y: number }[] = [];
  age = 0;
  banner = 0;
  done = false;
  private serial = 0;
  private spawned = 0;
  private nextBalloon = 0;
  private extra: Pair<number> = [0, 0];
  private streak: Pair<Streak> = [fresh(), fresh()];
  private cloudAt = 0;
  private bounceSide = 1;

  constructor(readonly count: number, private random: () => number, private emit: Emit) {
    this.vidas = [3, count === 2 ? 3 : 0];
  }
  get cuota() { return 12 + (this.oleada - 1) * 4; }
  get racha() { return this.streak[this.active].count; }
  get phase() {
    return this.done ? 'fin' : this.banner ? 'oleada' : this.acrobata.enLona ? 'esperando' : 'jugando';
  }
  estado() {
    const s = this.streak[this.active];
    return {
      oleada: this.oleada, cuota: this.cuota, reventados: this.reventados, publico: this.publico,
      vidas: [...this.vidas], turno: this.active + 1, puntaje: [...this.scores], racha: s.count,
      colorSeguido: { color: s.color, cuenta: s.same }, lona: { ...this.lona }, acrobata: { ...this.acrobata },
      globos: this.globos.map(({ id, x, y, color, pesado, impactos }) => ({ id, x, y, color, pesado, impactos })),
      nubes: this.nubes.map(n => ({ ...n }))
    };
  }
  private resetAir() {
    Object.assign(this.acrobata, { x: this.lona.x, y: 216, vx: 0, vy: 0, enLona: true });
  }
  private launch() {
    Object.assign(this.acrobata, { x: this.lona.x, y: 216, vx: 0, vy: -420, enLona: false });
    this.emit('salto', this.lona.x, 214);
  }
  private wave(n: number, banner: number) {
    this.oleada = n;
    this.banner = banner;
    this.lona.ancho = n < 4 ? 48 : n < 7 ? 40 : 32;
    this.reventados = 0;
    this.publico = 10;
    this.globos = [];
    this.nubes = [];
    this.spawned = 0;
    this.nextBalloon = this.age + banner;
    this.cloudAt = this.age + banner;
    this.streak[this.active] = fresh();
    this.resetAir();
  }
  private balloon(x: number, y: number, color: Color, pesado: boolean, still = 0) {
    this.globos.push({
      id: ++this.serial, x, y, origin: x, color, pesado, impactos: 0, age: 0, still,
      speed: Math.min(45, 18 + 3 * (this.oleada - 1)), touching: false
    });
  }
  private addScore(points: number) {
    const i = this.active;
    this.scores[i] += points;
    const thresholds = [5000, 15000];
    while (this.extra[i] < thresholds.length && this.scores[i] >= thresholds[this.extra[i]]) {
      this.extra[i]++;
      this.vidas[i] = Math.min(5, this.vidas[i] + 1);
      this.emit('cura', this.lona.x, 216);
    }
  }
  private lose() {
    const i = this.active;
    const other = i === 0 ? 1 : 0;
    this.vidas[i]--;
    this.streak[i] = fresh();
    this.emit('dano', this.acrobata.x, Math.min(228, this.acrobata.y));
    if (this.vidas[other]) this.active = other;
    this.done = this.vidas.every(v => !v);
    this.resetAir();
  }
  step(input: Controls) {
    if (this.done) return;
    this.age++;
    if (this.banner) { this.banner--; return; }
    const l = this.lona;
    const a = this.acrobata;
    const horizontal = axis(input, this.active, 'izquierda', 'derecha');
    l.x += input.pointer === null ? horizontal * 280 * DT : clamp(input.pointer - l.x, -600 * DT, 600 * DT);
    l.x = clamp(l.x, 14 + l.ancho / 2, 306 - l.ancho / 2);
    if (a.enLona) {
      a.x = l.x;
      if (input.press(this.active, 'A')) this.launch();
    }
    if (this.age >= this.nextBalloon) {
      this.balloon(24 + this.random() * 272, 244, colors[Math.floor(this.random() * 3)],
        this.oleada >= 3 && (this.spawned + 1) % 6 === 0);
      this.spawned++;
      this.nextBalloon = this.age + Math.round(60 * Math.max(0.6, 1.6 - 0.1 * (this.oleada - 1)));
    }
    if (this.oleada >= 5 && this.age >= this.cloudAt) {
      this.nubes.push({ x: -12, y: 60 + this.random() * 80 });
      this.cloudAt = this.age + 540;
    }
    for (const n of this.nubes) n.x += 40 * DT;
    this.nubes = this.nubes.filter(n => n.x < 332);
    if (!a.enLona) {
      const before = a.y;
      a.x += a.vx * DT;
      a.y += a.vy * DT + 260 * DT * DT;
      a.vy += 520 * DT;
      if (a.x <= 14 || a.x >= 306) {
        a.x = clamp(a.x, 14, 306);
        a.vx = a.x === 14 ? Math.abs(a.vx) : -Math.abs(a.vx);
      }
      if (a.y <= 30) {
        a.y = 30;
        a.vy = Math.abs(a.vy) * 0.6;
      }
      if (this.nubes.some(n => Math.abs(a.x - n.x) <= 17 && Math.abs(a.y - n.y) <= 10)) {
        if (a.vy !== 120) this.emit('falta', a.x, a.y);
        a.vy = 120;
      }
      if (a.vy > 0 && before <= 216 && a.y >= 216 && Math.abs(a.x - l.x) <= l.ancho / 2) {
        const off = clamp((a.x - l.x) / (l.ancho / 2), -1, 1);
        a.y = 216;
        a.vy = -(420 + 5 * Math.min(this.oleada - 1, 4));
        a.vx = clamp(0.35 * a.vx + 170 * off, -220, 220);
        if (Math.abs(off) < 0.08 && Math.abs(a.vx) < 1) {
          a.vx = 20 * this.bounceSide;
          this.bounceSide *= -1;
        }
        this.streak[this.active] = fresh();
        this.emit('rebote', a.x, a.y);
      } else if (a.y >= 234) {
        this.lose();
        if (this.done) return;
      }
    }
    const keep: Balloon[] = [];
    for (const b of this.globos) {
      if (b.still) b.still--;
      else {
        b.age++;
        b.x = b.origin + Math.sin(b.age * Math.PI / 60) * 6;
        b.y -= b.speed * DT;
      }
      if (b.y + 6 <= 30) {
        this.publico--;
        this.emit('escape', b.x, 30);
        if (!this.publico) {
          this.publico = 10;
          this.lose();
          if (this.done) return;
        }
        continue;
      }
      const touches = !a.enLona && Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 12;
      if (touches && !b.touching) {
        b.impactos++;
        this.emit('globo', b.x, b.y);
        if (b.impactos >= (b.pesado ? 2 : 1)) {
          const s = this.streak[this.active];
          s.count = Math.min(8, s.count + 1);
          s.same = s.color === b.color ? s.same + 1 : 1;
          s.color = b.color;
          this.addScore((b.pesado ? 30 : 10) * s.count);
          if (s.same % 3 === 0) {
            this.addScore(50);
            this.emit('combo', b.x, b.y);
          }
          if (++this.reventados >= this.cuota) {
            this.addScore(100 * this.vidas[this.active]);
            this.emit('oleada', a.x, a.y);
            this.wave(this.oleada + 1, 42);
            return;
          }
          continue;
        }
      }
      b.touching = touches;
      keep.push(b);
    }
    this.globos = keep;
  }
  fixture(name: string, ...args: unknown[]) {
    if (name === 'lanzarCentro') this.launch();
    else if (name === 'globo' && colors.some(c => c === args[2])) {
      const [x, y] = args.map(Number);
      // Consecutive fixture contacts also work for an intact heavy balloon at this spot.
      const heavy = args[3] === true;
      const existing = heavy && this.globos.find(b => b.pesado && b.origin === x && b.y === y);
      if (existing) existing.touching = false;
      else this.balloon(x, y, args[2] as Color, heavy, 60);
      Object.assign(this.acrobata, { x, y: y + 13, vx: 0, vy: -420, enLona: false });
    } else if (name === 'escape') this.balloon(25, 25, 'azul', false);
    else if (name === 'cuota') this.reventados = this.cuota - Number(args[0]);
    else if (name === 'oleada') this.wave(Number(args[0]), 0);
    else if (name === 'puntaje') this.scores[this.active] = Number(args[0]);
  }
}
