import { clamp, circle, gradient, hud, line, overlay, polygon, text, type Game,
  type Input, type Sound, type View } from './core.ts';

type Phase = 'intro' | 'jugando' | 'pausa' | 'transicion' | 'fin';
type Acrobat = { x: number; y: number; vx: number; vy: number; enVuelo: boolean };
type Row = { puntos: number; direccion: -1 | 1; globos: { x: number; vivo: boolean }[]; refill: number };
const pivotY = 540;
const arm = 94;
const balloonY = [119, 174, 229];
const colors = ['#ff627a', '#61cafa', '#ffd77d'];
const gravity = 0.30;
const sprites = [
  ['.....22222......', '....22222222....', '....331113......', '....311313......',
    '.....1111.......', '......22........', '....222222......', '..1122222211....',
    '.11..2222..11...', '.....3333.......', '....33..33......', '....33..33......',
    '...333..333.....', '...22....22.....', '..222....222....', '................'],
  ['......222.......', '....2222222.....', '....311113......', '....313113......',
    '.....1111.......', '......33........', '...22333322.....', '..1123333211....',
    '.11..3333..11...', '.....2222.......', '....22..22......', '....22..22......',
    '...222..222.....', '...33....33.....', '..333....333....', '................'],
];

export function circusImpulse(d: number, v: number) {
  const distance = clamp(d, 0, 1);
  return { vy: 11.5 + distance * 4.05 + clamp(v, 0, 24) * 0.035, angulo: 88 - distance * 7 };
}

export class Circus implements Game {
  readonly id = 'circo';
  score = 0;
  private phase: Phase = 'intro';
  private prior: Phase = 'intro';
  private lives = 5;
  private level = 1;
  private pivot = 400;
  private side = 1;
  private slope = 1;
  private flying = 0;
  private acrobats: Acrobat[] = [];
  private rows: Row[];
  private countdown = 50;
  private flipTimer = 0;
  private cleared = new Set<number>();
  private transition: 'miss' | 'level' | 'row' = 'miss';
  private particles: { x: number; y: number; age: number; color: string }[] = [];

  constructor(private readonly sound: (name: Sound) => void) {
    this.rows = [10, 5, 2].map((puntos, i) => ({
      puntos, direccion: i === 1 ? -1 : 1, globos: this.balloons(i), refill: 0,
    }));
    this.resetPair();
  }
  get over() { return this.phase === 'fin'; }

  setPaused(paused: boolean) {
    if (paused && this.phase !== 'pausa' && !this.over) {
      this.prior = this.phase;
      this.phase = 'pausa';
    } else if (!paused && this.phase === 'pausa') this.phase = this.prior;
  }

  estado = () => ({
    fase: this.phase, puntaje: this.score, vidas: this.lives, nivel: this.level,
    pivoteX: this.pivot, orientacion: this.side < 0 ? 'izq' as const : 'der' as const,
    acrobatas: this.acrobats.map((a) => ({ ...a })),
    filas: this.rows.map(({ puntos, direccion, globos }) => ({
      puntos, direccion, globos: globos.map((b) => ({ ...b })),
    })),
  });
  impulso = circusImpulse;

  fixture = (name: string, row = 0, i = 0) => {
    const active = this.acrobats[this.flying];
    if (this.over || this.phase === 'pausa' || this.phase === 'transicion') return;
    const start = () => { if (this.phase === 'intro') this.phase = 'jugando'; };
    if (name === 'recepcion') {
      start();
      const x = this.pivot + this.side * (arm - 8);
      const nextSlope = this.slope + (this.side - this.slope) * 0.28;
      Object.assign(active, { x, y: pivotY + (x - this.pivot) * nextSlope * 0.16 - 13, vx: 0, vy: 8 });
    } else if (name === 'caida') {
      start();
      Object.assign(active, { x: this.pivot < 400 ? 786 : 14, y: 573, vx: 0, vy: 10 });
    } else if (name === 'globo' && this.rows[row]?.globos[i]) {
      start();
      Object.assign(active, { x: this.rows[row].globos[i].x, y: balloonY[row] + 4, vx: 0, vy: -5 });
    } else if (name === 'dejarUno' && this.rows[row] && this.rows[row].refill === 0) {
      this.rows[row].globos.forEach((b, index) => { b.vivo = index === 0; });
    }
  };

  private balloons(row: number, clearOf?: Acrobat) {
    const regular = row === 2 ? 77 : 34 + row * 7;
    const offset = clearOf && Math.abs(clearOf.y - balloonY[row]) < 26 ? (clearOf.x + 40) % 80 : regular;
    return Array.from({ length: 10 }, (_, n) => ({ x: offset + 80 * n, vivo: true }));
  }
  private boardY(x: number) { return pivotY + (x - this.pivot) * this.slope * 0.16; }

  private resetPair() {
    this.flying = 0;
    this.side = this.slope = 1;
    this.flipTimer = 0;
    this.acrobats = [
      { x: this.pivot + arm, y: 390, vx: 0, vy: 3, enVuelo: true },
      { x: this.pivot - arm, y: this.boardY(this.pivot - arm) - 8, vx: 0, vy: 0, enVuelo: false },
    ];
  }

  update(input: Input) {
    if (this.over || this.phase === 'pausa') return;
    this.particles = this.particles.filter((p) => --p.age > 0);
    const a = this.acrobats[this.flying];
    this.rows.forEach((row, i) => {
      if (row.refill && --row.refill === 0) row.globos = this.balloons(i, a);
    });
    if (this.phase === 'transicion') {
      if (--this.countdown === 0) {
        if (this.transition === 'miss') this.resetPair();
        this.phase = 'jugando';
      }
      return;
    }
    const oldPivot = this.pivot;
    if (input.pointer) this.pivot = clamp(input.pointer.x, 106, 694);
    const move = Number(input.active('right')) - Number(input.active('left'));
    this.pivot = clamp(this.pivot + 8 * move, 106, 694);
    if (this.flipTimer > 0) this.flipTimer--;
    if (input.started('flip') && this.flipTimer === 0) {
      this.side *= -1;
      this.flipTimer = 12;
      this.sound('flip');
    }
    this.slope += (this.side - this.slope) * 0.28;
    const waiting = this.acrobats[1 - this.flying];
    waiting.x += this.pivot - oldPivot;
    waiting.x += clamp(this.pivot - this.side * arm - waiting.x, -22, 22);
    waiting.y = this.boardY(waiting.x) - 8;
    if (this.phase === 'intro') {
      if (--this.countdown <= 0) this.phase = 'jugando';
      return;
    }

    this.rows.forEach((row, i) => {
      for (const balloon of row.globos) {
        if (!balloon.vivo) continue;
        balloon.x += row.direccion * (1.05 + i * 0.36 + Math.min(this.level - 1, 8) * 0.19);
        if (balloon.x > 821) balloon.x -= 842;
        if (balloon.x < -21) balloon.x += 842;
      }
    });

    const oldY = a.y;
    a.vy += gravity;
    a.x += a.vx;
    a.y += a.vy;
    if ((a.x < 8 && a.vx < 0) || (a.x > 792 && a.vx > 0)) {
      a.x = clamp(a.x, 8, 792);
      a.vx *= -1;
    }
    this.popBalloons(a);
    if (this.rows.some((row) => row.refill === 38)) {
      this.phase = 'transicion';
      this.transition = 'row';
      this.countdown = 24;
      if (this.cleared.size === 3) {
        this.level++;
        this.cleared.clear();
        this.transition = 'level';
        this.countdown = 35;
        this.sound('reward');
      }
      return;
    }
    const distance = (a.x - this.pivot) * this.side;
    const surface = this.boardY(a.x);
    if (a.vy > 0 && distance >= 10 && distance <= arm + 8 && oldY + 8 <= surface && a.y + 8 >= surface) {
      const { vy, angulo } = circusImpulse(distance / arm, a.vy);
      a.enVuelo = false;
      a.vx = a.vy = 0;
      waiting.enVuelo = true;
      waiting.vy = -vy;
      waiting.vx = -this.side * vy / Math.tan(angulo * Math.PI / 180);
      this.flying = 1 - this.flying;
      this.side *= -1;
      a.y = surface - 8;
      this.sound('bounce');
    } else if (a.y + 8 >= 588) {
      a.y = 580;
      a.vx = a.vy = 0;
      this.lives--;
      this.sound('miss');
      this.phase = this.lives === 0 ? 'fin' : 'transicion';
      this.transition = 'miss';
      this.countdown = 28;
    }
  }

  private popBalloons(a: Acrobat) {
    this.rows.forEach((row, i) => {
      if (Math.abs(a.y - balloonY[i]) > 21) return;
      for (const balloon of row.globos) {
        if (!balloon.vivo || Math.hypot((a.x - balloon.x) / 21, (a.y - balloonY[i]) / 22) > 1) continue;
        balloon.vivo = false;
        this.score += row.puntos;
        this.sound('pop');
        this.particles.push({ x: balloon.x, y: balloonY[i], age: 18, color: colors[i] });
        if (row.globos.every((b) => !b.vivo)) {
          row.refill = 38;
          this.cleared.add(i);
          if (i === 0) {
            this.lives = Math.min(9, this.lives + 1);
            this.sound('reward');
          }
        }
      }
    });
  }

  render(ctx: CanvasRenderingContext2D, view: View) {
    gradient(ctx, '#291531', '#562631');
    for (let x = 25; x < 800; x += 38) {
      const depth = 1 - Math.abs(400 - x) / 550;
      polygon(ctx, [{ x, y: 64 }, { x: x + 12, y: 64 }, { x: 400 + (x - 400) * 1.53, y: 565 }],
        depth > 0.65 ? '#6d30402b' : '#9a42472e');
    }
    for (let x = 14; x < 800; x += 29) {
      ctx.fillStyle = '#e5a37733';
      ctx.fillRect(x, 567 - 7 * Math.sin(x * 0.091), 3, 3);
    }
    ctx.fillStyle = '#29162d';
    ctx.fillRect(0, 588, 800, 12);
    ctx.fillStyle = '#df8f6e';
    ctx.fillRect(0, 587, 800, 2);
    this.rows.forEach((row, i) => {
      const y = balloonY[i];
      line(ctx, [{ x: 0, y }, { x: 800, y }], '#f4a8a32b');
      for (const b of row.globos) {
        if (!b.vivo) continue;
        line(ctx, [{ x: b.x, y: y + 10 }, { x: b.x + 3, y: y + 18 },
          { x: b.x - 1, y: y + 23 }], '#e3b1a3');
        circle(ctx, b.x, y, 13, '#17132c');
        circle(ctx, b.x, y - 2, 11, colors[i]);
        ctx.fillStyle = '#fff8d8ba';
        ctx.fillRect(b.x - 6, y - 8, 4, 4);
      }
      if (row.refill) text(ctx, i === 0 ? '¡FILA ROJA! · VIDA EXTRA' : '¡FILA COMPLETA!',
        400, y, 18, colors[i], 'center');
    });
    if (!view.reducedMotion) {
      for (const p of this.particles) {
        const distance = (19 - p.age) * 1.5;
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x + Math.cos(i * Math.PI / 3) * distance, p.y + Math.sin(i * Math.PI / 3) * distance, 3, 3);
        }
      }
    }
    const x = this.pivot;
    polygon(ctx, [{ x: x - 24, y: 578 }, { x, y: pivotY }, { x: x + 24, y: 578 }], '#ca766e');
    polygon(ctx, [{ x: x - 15, y: 573 }, { x, y: pivotY + 8 }, { x: x + 15, y: 573 }], '#67334c');
    const ends = [x - arm, x + arm].map((end) => ({ x: end, y: this.boardY(end) }));
    line(ctx, ends, '#1c1832', 12);
    line(ctx, ends, '#ffbd7c', 5);
    circle(ctx, x, pivotY, 5, '#fff3de');
    const receiver = x + this.side * arm;
    const ry = this.boardY(receiver);
    polygon(ctx, [{ x: receiver - 6, y: ry + 10 }, { x: receiver + 6, y: ry + 10 },
      { x: receiver, y: ry + 16 }], '#fef1b0');
    this.acrobats.forEach((a, i) => {
      const palette = i === 0 ? ['#ffe3bd', '#ff727f', '#ead8ff'] : ['#ffd4a1', '#79f8cb', '#ffd576'];
      sprites[i].forEach((row, sy) => {
        for (let sx = 0; sx < 16; sx++) {
          if (row[sx] === '.') continue;
          ctx.fillStyle = palette[Number(row[sx]) - 1];
          ctx.fillRect(Math.round(a.x) - 8 + sx, Math.round(a.y) - 8 + sy, 1, 1);
        }
      });
    });
    hud(ctx, [['PUNTOS', String(this.score).padStart(5, '0')], ['VIDAS', String(this.lives), '#ff9c9b'],
      ['NIVEL', String(this.level), '#ffd885'], ['MANDOS', '← → · ␣']]);
    if (this.phase === 'intro') overlay(ctx, 'PISTA 01', '¡A la pista!', 'Recibe al acróbata en el extremo libre.', '#ff9e92');
    if (this.phase === 'pausa') overlay(ctx, 'PISTA 01', 'En pausa', 'Pulsa Reanudar para volver a la pista.', '#ff9e92');
    if (this.phase === 'fin') overlay(ctx, 'CIRCO · FIN DE PARTIDA', 'Baja el telón', 'Reinicia para volver a la pista.', '#ff9e92');
    if (this.phase === 'transicion' && this.transition !== 'row') text(ctx, this.transition === 'miss' ? '¡FUERA DE LA TABLA!' : `NIVEL ${this.level}`,
      400, 316, 29, '#ffddb1', 'center');
  }
}
