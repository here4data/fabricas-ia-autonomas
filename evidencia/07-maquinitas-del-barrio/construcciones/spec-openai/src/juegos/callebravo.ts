import { clamp, dt, type Evento, type FaseSistema, type Jugador, type Mandos } from '../core';

type Fase = FaseSistema | 'jugando' | 'desplazando';
type Accion = 'quieto' | 'camina' | 'salta' | 'puno' | 'patada' | 'herido';
const fichas = {
  maton: { pv: 2, v: 38, puntos: 100 },
  rapido: { pv: 1, v: 72, puntos: 150 },
  bruto: { pv: 5, v: 26, puntos: 300 },
  jefe: { pv: 14, v: 46, puntos: 1000 },
} as const;
type Tipo = keyof typeof fichas;
type Peleador = {
  n: Jugador; x: number; y: number; vx: number; vy: number; corazones: number; puntaje: number;
  invulnerable: number; accion: Accion; cuadro: number; cara: number; altura: number;
  ataque: 'puno' | 'patada' | null; edad: number; herido: number; caida: number; pasos: number;
};
type Enemigo = { id: number; tipo: Tipo; x: number; y: number; pv: number; aviso: number; quieto: number; reposo: number; cara: number };
const suelo = 204;
const jugador = (n: Jugador, x: number): Peleador => ({
  n, x, y: suelo, vx: 0, vy: 0, corazones: 5, puntaje: 0, invulnerable: 0, accion: 'quieto', cuadro: 0,
  cara: 1, altura: 0, ataque: null, edad: 0, herido: 0, caida: 0, pasos: 0,
});
const golpes = {
  puno: { ticks: 17, contacto: 5, alcance: 20, dano: 1, empuje: 6 },
  patada: { ticks: 25, contacto: 10, alcance: 28, dano: 2, empuje: 12 },
} as const;

export class CalleBravo {
  readonly cartucho = 'callebravo';
  fase: Fase = 'preparados';
  tramo = 1;
  bajasTramo = 0;
  hitstop = 0;
  desplazado = 0;
  private reloj = 0;
  private bajas = 0;
  private jefes = 0;
  private lado = 1;
  private id = 0;
  private proximo = 138;
  private jugadores: Peleador[];
  private enemigos: Enemigo[] = [];
  private churros: { x: number; y: number; ticks: number }[] = [];

  constructor(dos: boolean, private rand: () => number) {
    this.jugadores = dos ? [jugador(1, 145), jugador(2, 175)] : [jugador(1, 160)];
  }
  get puntaje() { return this.jugadores.map(p => p.puntaje); }
  private get t() { return this.reloj / 60; }
  private get intervalo() { return Math.round(60 * Math.max(.7, 2.3 - .02 * this.t)); }
  private crear(tipo: Tipo, x: number, y: number, quieto = 0) {
    this.enemigos.push({
      id: ++this.id, tipo, x, y, quieto, reposo: 0, aviso: 0, cara: x > 160 ? -1 : 1,
      pv: fichas[tipo].pv + (tipo === 'jefe' ? 2 * Math.floor(this.bajas / 20) : 0),
    });
  }
  private baja(n: number) {
    const totalJefes = (b: number) => b >= 10 ? Math.floor((b - 10) / 12) + 1 : 0;
    this.jefes += totalJefes(this.bajas + n) - totalJefes(this.bajas);
    this.bajas += n;
    this.bajasTramo += n;
  }
  private dano(p: Peleador, e: Evento[], origen?: number) {
    if (p.corazones === 0 || p.invulnerable > 0) return;
    if (origen !== undefined) {
      p.x = clamp(p.x + (Math.sign(p.x - origen) || -p.cara) * 6, 8, 312);
      this.hitstop = 4;
    }
    p.corazones--;
    p.invulnerable = 78;
    p.accion = 'herido';
    p.cuadro = 3;
    p.ataque = null;
    p.herido = 12;
    p.vx = 0;
    if (p.corazones === 0) p.caida = 60;
    if (this.jugadores.every(j => j.corazones === 0)) this.fase = 'fin';
    e.push({ tipo: 'dano', x: p.x, y: p.y - 12, fuerte: true });
  }
  private golpe(p: Peleador, reglas: typeof golpes[keyof typeof golpes], e: Evento[]) {
    for (const n of this.enemigos) {
      const frente = (n.x - p.x) * p.cara;
      if (n.pv <= 0 || frente < 0 || frente > reglas.alcance || Math.abs(n.y - p.y) >= 26) continue;
      n.pv -= reglas.dano;
      n.x += reglas.empuje * p.cara;
      this.hitstop = 4;
      e.push({ tipo: 'golpe', x: n.x, y: n.y - 13, fuerte: reglas.dano === 2 });
      if (n.pv <= 0) {
        this.baja(1);
        p.puntaje += fichas[n.tipo].puntos;
        if (n.tipo === 'bruto' || n.tipo === 'jefe') this.churros.push({ x: n.x, y: n.y, ticks: 480 });
        e.push({ tipo: 'baja', x: n.x, y: n.y - 10 });
      }
    }
  }
  private mover(p: Peleador, m: Mandos, e: Evento[]) {
    if (!p.corazones) return;
    if (p.herido > 0) p.herido--;
    const t = m.teclas(p.n);
    const dir = Number(t.tiene('derecha')) - Number(t.tiene('izquierda'));
    if (dir && !p.ataque) p.cara = dir;
    p.vx = !p.ataque && !p.herido ? dir * 95 : 0;
    p.x = clamp(p.x + p.vx * dt, 8, 312);
    if (t.pulso('arriba') && p.altura === 0 && !p.herido) {
      p.vy = -250;
      e.push({ tipo: 'salto', x: p.x, y: p.y });
    }
    if (p.altura < 0 || p.vy < 0) {
      p.altura = Math.min(0, p.altura + (p.vy + 400 * dt) * dt);
      p.vy = p.altura < 0 ? p.vy + 800 * dt : 0;
    }
    if (!p.ataque && !p.herido && (t.pulso('A') || t.pulso('B'))) {
      p.ataque = t.pulso('B') ? 'patada' : 'puno';
      p.edad = 0;
      e.push({ tipo: 'ataque', x: p.x + p.cara * 11, y: p.y + p.altura - 10 });
    }
    if (p.ataque) {
      const regla = golpes[p.ataque];
      if (++p.edad === regla.contacto) this.golpe(p, regla, e);
      if (p.edad >= regla.ticks) p.ataque = null;
    }
    p.accion = p.herido ? 'herido' : p.ataque ?? (p.altura < 0 ? 'salta' : p.vx ? 'camina' : 'quieto');
    p.cuadro = p.ataque ? 2 : p.herido ? 3 : p.accion === 'camina' ? Math.floor(p.pasos++ / 6) % 2 : 0;
  }
  private moverEnemigo(n: Enemigo, e: Evento[]) {
    if (n.quieto > 0) { n.quieto--; return; }
    let p: Peleador | undefined;
    for (const j of this.jugadores) {
      if (j.corazones && (!p || Math.hypot(j.x - n.x, j.y - n.y) < Math.hypot(p.x - n.x, p.y - n.y))) p = j;
    }
    if (!p) return;
    const dx = p.x - n.x;
    if (dx) n.cara = Math.sign(dx);
    const cerca = Math.abs(dx) <= 16 && Math.abs(p.y - n.y) < 26;
    if (n.aviso > 0) {
      if (--n.aviso === 0) {
        if (cerca && p.altura > -24) this.dano(p, e, n.x);
        n.reposo = 36;
      }
    } else if (n.reposo > 0) n.reposo--;
    else if (cerca) n.aviso = Math.round(17 + 19 * this.rand());
    else {
      const dy = p.y - n.y;
      const d = Math.hypot(dx, dy);
      const avance = d ? Math.min(1, fichas[n.tipo].v * dt / d) : 0;
      n.x += dx * avance;
      n.y += dy * avance;
    }
  }
  paso(m: Mandos, e: Evento[]) {
    if (this.fase !== 'jugando' && this.fase !== 'desplazando') return;
    this.reloj++;
    for (const p of this.jugadores) {
      if (p.invulnerable > 0) p.invulnerable--;
      if (!p.corazones && p.caida > 0) p.caida--;
    }
    for (const c of this.churros) c.ticks--;
    this.churros = this.churros.filter(c => c.ticks > 0);
    if (this.fase === 'desplazando') {
      if (++this.desplazado >= 60) {
        this.fase = 'jugando';
        this.tramo = this.tramo % 3 + 1;
        this.bajasTramo = Math.max(0, this.bajasTramo - 8);
        this.desplazado = 0;
        this.enemigos = [];
        this.churros = [];
        this.proximo = this.intervalo;
        for (const p of this.jugadores) if (p.corazones) {
          p.x = 40 + (p.n - 1) * 25;
          p.vx = p.vy = p.altura = 0;
          p.ataque = null;
        }
      }
      return;
    }
    if (this.hitstop > 0) { this.hitstop--; return; }
    if (this.bajasTramo >= 8) {
      this.fase = 'desplazando';
      this.desplazado = 0;
      e.push({ tipo: 'fase', x: 280, y: 176 });
      return;
    }
    for (const p of this.jugadores) this.mover(p, m, e);
    this.enemigos = this.enemigos.filter(n => n.pv > 0);
    if (!this.hitstop) for (const n of this.enemigos) this.moverEnemigo(n, e);
    for (const c of this.churros) {
      const p = this.jugadores.find(p => p.corazones > 0 && p.corazones < 5 && Math.abs(p.x - c.x) < 12 && Math.abs(p.y + p.altura - c.y) < 12);
      if (p) {
        p.corazones++;
        c.ticks = 0;
        e.push({ tipo: 'cura', x: c.x, y: c.y });
      }
    }
    this.churros = this.churros.filter(c => c.ticks > 0);
    const tope = 2 + Math.min(3, Math.floor(this.t / 25)) + this.jugadores.length - 1;
    if (this.proximo > 0) this.proximo--;
    if (this.enemigos.length < tope && (this.proximo <= 0 || this.jefes > 0) && this.bajasTramo < 8) {
      const tipos: Tipo[] = this.t < 10 ? ['maton'] : this.t < 25 ? ['maton', 'rapido'] : ['maton', 'rapido', 'bruto'];
      const tipo = this.jefes > 0 ? 'jefe' : tipos[Math.floor(this.rand() * tipos.length)];
      if (tipo === 'jefe') this.jefes--;
      this.crear(tipo, this.lado === 1 ? 326 : -6, suelo);
      this.lado *= -1;
      this.proximo = this.intervalo;
    }
  }
  estado() {
    return {
      fase: this.fase, tramo: this.tramo, bajasTramo: this.bajasTramo, t: this.t, hitstop: this.hitstop,
      jugadores: this.jugadores.map(({ n, x, y, vx, vy, corazones, puntaje, invulnerable, accion, cuadro, altura }) =>
        ({ n, x, y: y + altura, vx, vy, corazones, puntaje, invulnerable: invulnerable / 60, accion, cuadro })),
      enemigos: this.enemigos.map(({ id, tipo, x, y, pv, aviso }) => ({ id, tipo, x, y, pv, avisando: aviso > 0 })),
      churros: this.churros.map(({ x, y, ticks }) => ({ x, y, vida: ticks / 60 })),
    };
  }
  actores() { return this.jugadores.map(({ cara, caida }) => ({ cara, caida })); }
  fixture(nombre: string, ...args: unknown[]) {
    const [x, dx, dy] = args, p = this.jugadores[0];
    if (nombre === 'enemigo' && (x === 'maton' || x === 'rapido' || x === 'bruto' || x === 'jefe') &&
      typeof dx === 'number' && typeof dy === 'number') this.crear(x, p.x + dx, p.y + dy, 60);
    if (nombre === 'bajas' && typeof x === 'number' && Number.isSafeInteger(x) && x > 0) this.baja(x);
    if (nombre === 'churro' && typeof x === 'number') this.churros.push({ x: p.x + x, y: p.y, ticks: 480 });
    if (nombre === 'herir' && (x === 1 || x === 2)) {
      const j = this.jugadores[x - 1];
      if (j) this.dano(j, []);
    }
  }
}
