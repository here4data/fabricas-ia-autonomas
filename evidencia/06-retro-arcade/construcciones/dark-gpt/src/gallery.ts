import { clamp, circle, gradient, hud, line, overlay, polygon, text, type Game,
  type Point, type Sound, type View } from './core.ts';

type Phase = 'INTRO_COMPANION' | 'SPAWN' | 'FLYING' | 'HIT_FALL' | 'FLY_AWAY' |
  'COMPANION_RETRIEVE' | 'COMPANION_SHRUG' | 'NEXT_WAVE' | 'LEVEL_RESULT' | 'NEXT_LEVEL' | 'GAME_OVER';
type DuckState = 'volando' | 'cayendo' | 'huyendo' | 'fuera';
type Duck = Point & { id: number; state: DuckState; vx: number; vy: number; turn: number; angle: number };
const meadow = 481;
const waveSizes = [2, 2, 1, 2, 1, 2];

export class Gallery implements Game {
  readonly id = 'tiro';
  score = 0;
  private phase: Phase = 'INTRO_COMPANION';
  private paused = false;
  private level = 1;
  private wave = 0;
  private hits = 0;
  private spawned = 0;
  private ammo = 3;
  private time = 0;
  private age = 0;
  private idCounter = 0;
  private hitThisWave = 0;
  private flash = 0;
  private pointer: Point | null = null;
  private aimTicks = 0;
  private flashAt: Point = { x: 400, y: 300 };
  private ducks: Duck[] = [];
  private shots: Point[] = [];

  constructor(private readonly sound: (name: Sound) => void, private readonly random: () => number) {}
  get over() { return this.phase === 'GAME_OVER'; }
  get aiming() { return this.phase === 'FLYING' && !this.paused; }
  private get threshold() { return Math.min(9, this.level + 5); }
  private get availableAmmo() { return this.ammo - this.shots.length; }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.shots.length = 0;
  }
  point(p: Point | null) { this.pointer = p; }
  disparar = (x: number, y: number) => {
    if (this.aiming && this.availableAmmo > 0 && Number.isFinite(x) && Number.isFinite(y)) this.shots.push({ x, y });
  };
  estado = () => ({
    fase: this.phase, nivel: this.level, umbral: this.threshold, patosNivel: this.spawned,
    aciertos: this.hits, balas: this.availableAmmo, tiempoRestante: this.time / 60, puntaje: this.score,
    destello: this.flash > 0,
    patos: this.ducks.map(({ id, x, y, state }) => ({ id, x, y, vivo: state === 'volando' || state === 'huyendo', estado: state })),
  });

  private enter(phase: Phase) { this.phase = phase; this.age = 0; }

  private spawn() {
    const count = waveSizes[this.wave];
    this.ducks = Array.from({ length: count }, (_, i) => {
      const direction = (i + this.wave) % 2 === 0 ? 1 : -1;
      return {
        id: ++this.idCounter,
        x: direction > 0 ? 86 + 56 * i : 714 - 56 * i, y: 365 - i * 95,
        vx: direction * (2.1 + this.random() * 1.4), vy: -2 - this.random() * 2.2,
        turn: 28 + Math.floor(this.random() * 30), angle: 0, state: 'volando',
      };
    });
    this.spawned += count;
    this.hitThisWave = 0;
    this.ammo = 3;
    this.time = Math.max(300, 600 - 20 * (this.level - 1));
  }

  update() {
    if (this.paused || this.over) return;
    if (this.flash > 0) this.flash--;
    if (this.aimTicks > 0) this.aimTicks--;
    this.age++;
    switch (this.phase) {
      case 'INTRO_COMPANION':
        if (this.age >= 150) { this.spawn(); this.enter('SPAWN'); }
        break;
      case 'SPAWN':
        if (this.age >= 16) this.enter('FLYING');
        break;
      case 'FLYING':
        this.processShots(this.shots);
        if (this.time > 0) this.time--;
        this.moveDucks();
        if (this.ammo === 0 || !this.time || !this.ducks.some((d) => d.state === 'volando')) {
          if (this.hitThisWave) this.enter('HIT_FALL');
          else this.flee();
        }
        break;
      case 'HIT_FALL':
        this.moveDucks();
        if (!this.ducks.some((d) => d.state === 'cayendo')) {
          this.enter('COMPANION_RETRIEVE');
          this.sound('reward');
        }
        break;
      case 'COMPANION_RETRIEVE':
        this.moveDucks();
        if (this.age >= 60) {
          if (this.ducks.some((d) => d.state === 'volando')) this.flee();
          else this.enter('NEXT_WAVE');
        }
        break;
      case 'FLY_AWAY':
        this.moveDucks();
        if (this.age >= 35 && !this.ducks.some((d) => d.state === 'huyendo')) {
          this.enter('COMPANION_SHRUG');
          this.sound('owl');
        }
        break;
      case 'COMPANION_SHRUG':
        if (this.age >= 52) this.enter('NEXT_WAVE');
        break;
      case 'NEXT_WAVE':
        if (this.age >= 32) {
          if (this.spawned === 10) this.enter('LEVEL_RESULT');
          else {
            this.wave++;
            this.spawn();
            this.enter('SPAWN');
          }
        }
        break;
      case 'LEVEL_RESULT':
        if (this.age >= 116) {
          if (this.hits >= this.threshold) {
            this.level++;
            this.wave = this.hits = this.spawned = 0;
            this.ammo = 3;
            this.time = 0;
            this.ducks = [];
            this.enter('NEXT_LEVEL');
            this.sound('reward');
          } else {
            this.enter('GAME_OVER');
            this.sound('miss');
          }
        }
        break;
      case 'NEXT_LEVEL':
        if (this.age >= 85) { this.spawn(); this.enter('SPAWN'); }
        break;
    }
    this.shots.length = 0;
  }

  private processShots(shots: Point[]) {
    for (const p of shots) {
      this.flashAt = p;
      this.aimTicks = 30;
      this.flash = 2;
      this.ammo--;
      this.sound('shot');
      let nearest = 1;
      let target: Duck | undefined;
      for (const d of this.ducks) {
        if (d.state !== 'volando') continue;
        const distance = Math.hypot((d.x - p.x) / 30, (d.y - p.y) / 21);
        if (distance <= nearest) { nearest = distance; target = d; }
      }
      if (target) {
        target.state = 'cayendo';
        target.vy = 0.8;
        this.hitThisWave++;
        this.hits++;
        this.score += 100;
        this.sound('hit');
      }
    }
  }

  private flee() {
    for (const d of this.ducks) {
      if (d.state !== 'volando') continue;
      d.state = 'huyendo';
      d.vy = -5;
    }
    this.enter('FLY_AWAY');
    this.sound('miss');
  }

  private moveDucks() {
    for (const d of this.ducks) {
      if (d.state === 'fuera') continue;
      if (d.state === 'volando') {
        const extra = Math.min(this.level - 1, 10) * 0.17;
        if (--d.turn <= 0) {
          d.turn = 25 + Math.floor(this.random() * 31);
          d.vy = (this.random() - 0.5) * 7;
          if (this.random() < 0.28) d.vx *= -1;
          d.vx = Math.sign(d.vx) * (2 + 2.3 * this.random());
        }
        d.x += d.vx + Math.sign(d.vx) * extra;
        d.y += d.vy + Math.sin((this.age + d.id * 13) / 8) * (0.65 + extra);
        if (d.x <= 34 || d.x >= 766) {
          d.x = clamp(d.x, 34, 766);
          d.vx = d.x === 34 ? Math.abs(d.vx) : -Math.abs(d.vx);
        }
        if (d.y < 103 || d.y > 444) {
          d.y = clamp(d.y, 103, 444);
          d.vy = d.y === 103 ? Math.abs(d.vy) + 0.35 : -Math.abs(d.vy) - 0.35;
        }
      } else if (d.state === 'cayendo') {
        d.vy += 0.36;
        d.y += d.vy;
        d.x = clamp(d.x + d.vx * 0.18, 30, 770);
        d.angle += 0.19;
        if (d.y >= meadow) d.state = 'fuera';
      } else {
        d.vy = Math.max(-13, d.vy - 0.24);
        d.x = clamp(d.x + d.vx * 0.65, 34, 766);
        d.y += d.vy;
        if (d.y < 40) d.state = 'fuera';
      }
    }
  }

  private duck(ctx: CanvasRenderingContext2D, d: Duck, view: View) {
    const wing = view.reducedMotion ? 0 : Math.sin((view.tick + 5 * d.id) / 2.7) * 12;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.scale(d.vx < 0 ? -1 : 1, 1);
    polygon(ctx, [{ x: -27, y: -9 }, { x: -7, y: -4 }, { x: -17, y: 9 }, { x: -29, y: 0 }], '#6d6c86');
    ctx.fillStyle = '#1f2039';
    ctx.beginPath();
    ctx.ellipse(-3, 5, 23, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6abbb5';
    ctx.beginPath();
    ctx.ellipse(-4, 3, 19, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [{ x: 4, y: 3 }, { x: -23, y: wing - 10 }, { x: -7, y: wing - 16 },
      { x: 7, y: -5 }], '#cce0cc');
    circle(ctx, 14, -8, 12, '#282944');
    circle(ctx, 14, -9, 9.5, '#a2ddd0');
    polygon(ctx, [{ x: 21, y: -12 }, { x: 33, y: -8 }, { x: 20, y: -4 }], '#ffd18b');
    circle(ctx, 17, -11, 3, '#222039');
    circle(ctx, -8, 10, 3.4, '#faad70');
    ctx.restore();
  }

  private owl(ctx: CanvasRenderingContext2D, x: number, y: number, look: number, shrug: boolean, retrieve: boolean) {
    ctx.save();
    ctx.translate(x, y);
    circle(ctx, 0, 3, 39, '#2e263c');
    circle(ctx, 0, 1, 35, '#9d624c');
    circle(ctx, 0, 11, 26, '#eab279');
    for (const side of [-1, 1]) {
      polygon(ctx, [{ x: side * 19, y: -24 }, { x: side * 27, y: -44 }, { x: side * 34, y: -19 }], '#c18a61');
      polygon(ctx, [{ x: side * 23, y: 2 }, { x: side * (shrug ? 57 : 43), y: shrug ? -17 : 20 },
        { x: side * 23, y: 28 }], '#b57955');
      ctx.fillStyle = '#f5bc7b';
      ctx.fillRect(side * 13 - 5, 34, 10, 4);
    }
    for (const side of [-1, 1]) {
      circle(ctx, side * 15 + look, -11, 15, '#48334b');
      circle(ctx, side * 15 + look, -11, 11, '#ffdb95');
      circle(ctx, side * 15 + look * 1.7, -11, 5, '#26213d');
    }
    polygon(ctx, [{ x: look - 6, y: -2 }, { x: look + 6, y: -2 }, { x: look, y: 8 }], '#b2744c');
    if (retrieve) {
      ctx.fillStyle = '#684a52';
      ctx.fillRect(-28, 17, 56, 20);
      ctx.fillStyle = '#ffcd80';
      ctx.fillRect(-25, 16, 50, 5);
      for (let i = 0; i < this.hitThisWave; i++) {
        circle(ctx, 12 * (2 * i - this.hitThisWave + 1), 16, 7, '#a6d9cd');
      }
    }
    ctx.restore();
  }

  render(ctx: CanvasRenderingContext2D, view: View) {
    gradient(ctx, '#503e66', '#e8987e', 535);
    ctx.save();
    ctx.beginPath();
    ctx.arc(630, 260, 100, 0, 2 * Math.PI);
    ctx.clip();
    for (let y = 155; y <= 355; y += 14) {
      ctx.fillStyle = y < 238 ? '#ffd499' : '#ffc28e';
      ctx.fillRect(530, y, 200, 11);
    }
    ctx.restore();
    for (let i = 0; i < 13; i++) {
      const x = (137 * i + 17) % 800, y = 142 + (71 * i % 185);
      ctx.fillStyle = '#fbc2a05c';
      ctx.fillRect(x, y, 38 + i * 4, 3);
    }
    for (let layer = 0; layer < 3; layer++) {
      const points: Point[] = [];
      for (let x = 0; x <= 800; x += 16) {
        points.push({ x, y: 391 + layer * 33 + Math.sin(x * 0.008 + layer) * 33 + Math.sin(x * 0.02 + layer * 13) * 9 });
      }
      polygon(ctx, [...points, { x: 800, y: 600 }, { x: 0, y: 600 }], ['#694964', '#51435f', '#3e4659'][layer]);
    }
    for (let i = 0; i < 120; i++) {
      const x = (173 * i + 11) % 800, y = 488 + (103 * i % 110);
      ctx.fillStyle = i % 6 ? '#566476' : '#d8a083';
      ctx.fillRect(x, y, i % 6 ? 4 : 7, 2);
    }
    if (this.phase === 'INTRO_COMPANION') {
      const f = clamp(this.age / 56, 0, 1);
      const hide = clamp((this.age - 117) / 33, 0, 1);
      const look = this.age < 66 ? 0 : this.age < 89 ? -6 : this.age < 114 ? 6 : 0;
      this.owl(ctx, 402 - 153 * (1 - f), 467 - 298 * (1 - f) ** 2 + hide * 88, look, false, false);
    } else if (this.phase === 'COMPANION_RETRIEVE' || this.phase === 'COMPANION_SHRUG') {
      this.owl(ctx, 400, 466 + Math.max(0, 13 - this.age) * 4, 0,
        this.phase === 'COMPANION_SHRUG', this.phase === 'COMPANION_RETRIEVE');
    }
    for (let i = 0; i < 40; i++) {
      const x = i * 21 - 9, y = 510 + Math.round(9 * Math.sin(i * 3.9));
      polygon(ctx, [{ x: x - 12, y: y + 20 }, { x: x, y: y - 10 }, { x: x + 17, y: y + 20 }],
        i % 2 ? '#313952' : '#344057');
    }
    for (const d of this.ducks) if (d.state !== 'fuera') this.duck(ctx, d, view);
    if (this.phase === 'INTRO_COMPANION') {
      text(ctx, 'BRUMA · GUÍA DE LA PRADERA', 400, 116, 22, '#ffdead', 'center');
      text(ctx, `Nivel ${this.level} · Atrapa ${this.threshold} de 10`, 400, 149, 18, '#ffe4d5', 'center');
    }
    if (this.phase === 'FLY_AWAY') text(ctx, '¡ALZAN EL VUELO!', 400, 121, 24, '#ffe0a6', 'center');
    if (this.phase === 'COMPANION_RETRIEVE') text(ctx, `BRUMA RECOGE ${this.hitThisWave === 1 ? 'LA CAPTURA' : 'LAS CAPTURAS'}`,
      400, 145, 22, '#ffd6a2', 'center');
    if (this.phase === 'COMPANION_SHRUG') text(ctx, 'SE ESCAPARON', 400, 145, 22, '#ffd6a2', 'center');
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i < this.hits ? '#afe3c9' : i < this.spawned ? '#b58288' : '#6e6479';
      ctx.fillRect(290 + i * 23, 555, 13, 9);
    }
    text(ctx, `META ${this.threshold}/10`, 400, 580, 15, '#f4d0b6', 'center');
    hud(ctx, [['PUNTOS', String(this.score).padStart(5, '0')], ['BALAS', `${this.availableAmmo} / 3`, '#ffd48e'],
      ['NIVEL', String(this.level), '#c1e4cc'], ['TIEMPO', `${Math.ceil(this.time / 60)} s`]]);
    if (this.flash) {
      if (view.reducedFlash) {
        circle(ctx, this.flashAt.x, this.flashAt.y, 24, '#ffebb15c');
        circle(ctx, this.flashAt.x, this.flashAt.y, 12, '#ffe6ad7d');
      } else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 800, 600);
      }
    }
    const aim = (this.aiming ? this.pointer : null) ?? (this.aimTicks > 0 ? this.flashAt : null);
    if (aim && (!this.flash || view.reducedFlash)) {
      const { x, y } = aim;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, 2 * Math.PI);
      ctx.strokeStyle = '#221a34';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#fff1c7';
      ctx.lineWidth = 2;
      ctx.stroke();
      line(ctx, [{ x: x - 20, y }, { x: x + 20, y }], '#fff1c7', 2);
      line(ctx, [{ x, y: y - 20 }, { x, y: y + 20 }], '#fff1c7', 2);
    }
    if (this.phase === 'LEVEL_RESULT') overlay(ctx, `NIVEL ${this.level} · RESULTADO`, `${this.hits} de 10 capturas`,
      this.hits >= this.threshold ? '¡Meta lograda! Sigue la siguiente ronda.' : `La meta era ${this.threshold} de 10.`, '#ffd3a0');
    if (this.phase === 'NEXT_LEVEL') overlay(ctx, `NIVEL ${this.level}`, 'Un nuevo vuelo', `Meta: ${this.threshold} de 10 patos.`, '#ffd3a0');
    if (this.over) overlay(ctx, 'GALERÍA · FIN DE PARTIDA', 'Cae la tarde', 'Reinicia para volver a la pradera.', '#ffd3a0');
    if (this.paused && !this.over) overlay(ctx, 'PRADERA 03', 'En pausa', 'Pulsa Reanudar para volver a la pradera.', '#ffd3a0');
  }
}
