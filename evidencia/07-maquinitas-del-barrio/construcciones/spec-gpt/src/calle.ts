import { axis, clamp, DT, type Controls, type Emit, type Pair } from './core';

type EnemyType = 'maton' | 'rapido' | 'bruto' | 'jefe';
type Action = 'quieto' | 'camina' | 'salta' | 'puno' | 'patada' | 'herido';
const stats = {
  maton: { pv: 2, speed: 38, score: 100, range: 15, tell: 17 },
  rapido: { pv: 1, speed: 72, score: 150, range: 15, tell: 19 },
  bruto: { pv: 5, speed: 26, score: 300, range: 22, tell: 30 },
  jefe: { pv: 14, speed: 46, score: 1000, range: 25, tell: 36 }
};
interface Fighter {
  n: number; x: number; ground: number; height: number; vx: number; vy: number;
  corazones: number; puntaje: number; inv: number; accion: Action; cuadro: number;
  face: number; attack: number; kick: boolean; hurt: number; fall: number; shove: number;
}
interface Enemy {
  id: number; tipo: EnemyType; x: number; y: number; pv: number; face: number;
  tell: number; cooldown: number; still: number; shove: number; target: number;
}
const fighter = (n: number, x: number): Fighter => ({
  n, x, ground: 204, height: 0, vx: 0, vy: 0, corazones: 5, puntaje: 0, inv: 0, accion: 'quieto',
  cuadro: 0, face: n === 1 ? 1 : -1, attack: 0, kick: false, hurt: 0, fall: 0, shove: 0
});

export class Calle {
  readonly id = 'callebravo';
  players: Fighter[];
  enemies: Enemy[] = [];
  churros: { x: number; y: number; life: number }[] = [];
  tramo = 1;
  bajasTramo = 0;
  private kills = 0;
  age = 0;
  hitstop = 0;
  scroll = 0;
  done = false;
  private spawnAt = 24;
  private serial = 0;
  private side = -1;

  constructor(readonly count: number, private random: () => number, private emit: Emit) {
    this.players = count === 2 ? [fighter(1, 142), fighter(2, 178)] : [fighter(1, 160)];
  }

  get scores(): Pair<number> { return [this.players[0].puntaje, this.players[1]?.puntaje ?? 0]; }
  get phase() { return this.done ? 'fin' : this.scroll ? 'desplazando' : 'jugando'; }
  estado() {
    return {
      tramo: this.tramo, bajasTramo: this.bajasTramo, t: this.age * DT, hitstop: this.hitstop,
      jugadores: this.players.map(p => ({
        n: p.n, x: p.x, y: p.ground + p.height, vx: p.vx, vy: p.vy, corazones: p.corazones,
        puntaje: p.puntaje, invulnerable: p.inv * DT, accion: p.accion, cuadro: p.cuadro
      })),
      enemigos: this.enemies.map(e => ({ id: e.id, tipo: e.tipo, x: e.x, y: e.y, pv: e.pv, avisando: e.tell > 0 })),
      churros: this.churros.map(c => ({ x: c.x, y: c.y, vida: c.life * DT }))
    };
  }

  private add(tipo: EnemyType, x: number, y: number, still = 0) {
    this.enemies.push({
      id: ++this.serial, tipo, x, y, pv: stats[tipo].pv + (tipo === 'jefe' ? 2 * Math.floor(this.kills / 20) : 0),
      face: x < 160 ? 1 : -1, still, tell: 0, cooldown: 0, shove: 0, target: 1
    });
  }
  private spawn(tipo: EnemyType) {
    this.add(tipo, this.side < 0 ? -8 : 328, 188 + this.random() * 18);
    this.side *= -1;
  }
  private damage(p: Fighter, from: number) {
    if (!p.corazones || p.inv) return;
    p.corazones--;
    p.inv = 78;
    p.hurt = 15;
    p.attack = 0;
    p.accion = 'herido';
    p.cuadro = 0;
    p.shove = from * 110;
    if (from) this.hitstop = 4;
    this.emit('dano', p.x, p.ground - 14);
    if (!p.corazones) {
      p.fall = 60;
      p.vx = p.vy = 0;
      this.done = this.players.every(j => !j.corazones);
    }
  }
  private strike(p: Fighter) {
    let connected = false;
    let spawnBoss = false;
    for (const e of this.enemies) {
      const dx = (e.x - p.x) * p.face;
      if (!e.pv || dx < 0 || dx > (p.kick ? 28 : 20) || Math.abs(e.y - p.ground) >= 26) continue;
      connected = true;
      e.pv = Math.max(0, e.pv - (p.kick ? 2 : 1));
      e.shove = p.face * (p.kick ? 190 : 105);
      e.tell = 0;
      e.cooldown = 24;
      this.emit(p.kick ? 'patada' : 'golpe', e.x, e.y - 14);
      if (!e.pv) {
        p.puntaje += stats[e.tipo].score;
        this.kills++;
        this.bajasTramo++;
        if (this.kills % 12 === 10) spawnBoss = true;
        if (e.tipo === 'bruto' || e.tipo === 'jefe') this.churros.push({ x: e.x, y: e.y, life: 480 });
      }
    }
    if (connected) {
      this.hitstop = 4;
      this.enemies = this.enemies.filter(e => e.pv);
      if (spawnBoss) this.spawn('jefe');
    }
    return connected;
  }

  step(input: Controls) {
    if (this.done) return;
    this.age++;
    for (const p of this.players) {
      if (p.inv) p.inv--;
      if (p.fall) p.fall--;
    }
    for (const c of this.churros) c.life--;
    this.churros = this.churros.filter(c => c.life > 0);
    if (this.hitstop) { this.hitstop--; return; }
    if (this.scroll) {
      if (!--this.scroll) {
        this.tramo = this.tramo % 3 + 1;
        this.bajasTramo = 0;
        this.spawnAt = this.age + 30;
      }
      return;
    }
    for (const p of this.players) {
      if (!p.corazones) continue;
      const n = p.n === 1 ? 0 : 1;
      const h = axis(input, n, 'izquierda', 'derecha');
      if (!p.hurt && !p.attack) {
        if (h) p.face = h;
        if (input.down(n, 'A') || input.down(n, 'B')) {
          p.attack = 1;
          p.kick = input.down(n, 'B');
        }
        if (input.press(n, 'arriba') && p.height === 0) {
          p.vy = -250;
          this.emit('salto', p.x, p.ground);
        }
      }
      p.vx = p.shove + (p.attack || p.hurt ? 0 : h * 95);
      p.x = clamp(p.x + p.vx * DT, 10, 310);
      p.shove *= 0.77;
      if (p.height < 0 || p.vy < 0) {
        p.height = Math.min(0, p.height + p.vy * DT + 400 * DT * DT);
        p.vy = p.height === 0 ? 0 : p.vy + 800 * DT;
      }
      if (p.hurt) {
        p.hurt--;
        p.accion = 'herido';
      } else if (p.attack) {
        p.accion = p.kick ? 'patada' : 'puno';
        if (p.attack === (p.kick ? 10 : 5) && !this.strike(p)) this.emit('salto');
        if (++p.attack > (p.kick ? 25 : 17)) p.attack = 0;
      } else p.accion = p.height < 0 ? 'salta' : h ? 'camina' : 'quieto';
      p.cuadro = p.accion === 'camina' ? Math.floor(this.age / 7) % 2 : 0;
    }
    if (this.hitstop) return;
    for (const c of this.churros) {
      const p = this.players.find(p => p.corazones && p.corazones < 5 && Math.abs(p.x - c.x) <= 11 &&
        Math.abs(p.ground + p.height - c.y) <= 11);
      if (p) {
        p.corazones++;
        c.life = 0;
        this.emit('cura', p.x, c.y - 8);
      }
    }
    this.churros = this.churros.filter(c => c.life > 0);
    if (this.bajasTramo >= 8) {
      this.scroll = 60;
      this.enemies = this.enemies.filter(e => e.tipo === 'jefe');
      for (const e of this.enemies) e.tell = 0;
      this.emit('avance');
      return;
    }
    const t = this.age * DT;
    const cap = Math.floor(2 + Math.min(3, t / 25) + this.count - 1);
    if (this.age >= this.spawnAt && this.enemies.length < cap) {
      const pick = this.random();
      this.spawn(t >= 25 && pick < 0.24 ? 'bruto' : t >= 10 && pick < 0.55 ? 'rapido' : 'maton');
      this.spawnAt = this.age + Math.round(60 * Math.max(0.7, 2.3 - 0.02 * t));
    }
    for (const e of this.enemies) {
      if (this.done) break;
      if (Math.abs(e.shove) > 1) {
        e.x = clamp(e.x + e.shove * DT, 3, 317);
        e.shove *= 0.79;
      }
      if (e.still) { e.still--; continue; }
      if (e.cooldown) e.cooldown--;
      const dist = (p: Fighter) => Math.hypot(p.x - e.x, p.ground - e.y);
      const p = this.players.filter(p => p.corazones).sort((a, b) => dist(a) - dist(b))[0];
      const s = stats[e.tipo];
      if (e.tell) {
        if (!--e.tell) {
          const target = this.players[e.target - 1];
          if (Math.abs(target.x - e.x) <= s.range + 3 && Math.abs(target.ground - e.y) < 26 && target.height > -17) {
            this.damage(target, e.face);
          }
          e.cooldown = 45;
          if (this.hitstop) break;
        }
        continue;
      }
      const dx = p.x - e.x;
      const dy = p.ground - e.y;
      e.face = Math.sign(dx) || e.face;
      if (Math.abs(dx) <= s.range && Math.abs(dy) < 10) {
        if (!e.cooldown) { e.tell = s.tell; e.target = p.n; }
      } else {
        const length = Math.hypot(dx, dy);
        e.x += dx / length * s.speed * DT;
        e.y += dy / length * s.speed * DT;
      }
    }
  }

  fixture(name: string, ...args: unknown[]) {
    const p = this.players[0];
    if (name === 'enemigo' && typeof args[0] === 'string' && Object.hasOwn(stats, args[0])) {
      this.add(args[0] as EnemyType, p.x + Number(args[1]), p.ground + Number(args[2]), 60);
    } else if (name === 'bajas') {
      const count = Number(args[0]);
      this.kills += count;
      this.bajasTramo += count;
    } else if (name === 'churro') this.churros.push({ x: p.x + Number(args[0]), y: p.ground, life: 480 });
    else if (name === 'herir') {
      const target = this.players[Number(args[0]) - 1];
      if (target) this.damage(target, 0);
    }
  }
}
