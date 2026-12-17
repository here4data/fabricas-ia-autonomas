import { clamp, dt, otro, type Evento, type FaseSistema, type Jugador, type Mandos } from '../core';

type Fase = FaseSistema | 'apuntando' | 'cargando' | 'rodando' | 'ronda';
type Cuerpo = { x: number; y: number; vx: number; vy: number; r: number };
type Canica = Cuerpo & { id: number; dorada: boolean };
const circulo = { x: 160, y: 120, r: 80 };
const tiritaNueva = (): Cuerpo => ({ x: 160, y: 222, vx: 0, vy: 0, r: 5 });
const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const fuera = (a: Cuerpo) => distancia(a, circulo) > circulo.r;
const rapidez = (a: Cuerpo) => Math.hypot(a.vx, a.vy);
const sub = dt / 4;

export class Canicazo {
  readonly cartucho = 'canicazo';
  fase: Fase = 'preparados';
  ronda = 1;
  turno: Jugador = 1;
  puntaje = [0, 0];
  aviso = 0;
  private tiros = [0, 0];
  private fuerza = 0;
  private angulo = -90;
  private carga = 0;
  private tirita = tiritaNueva();
  private canicas: Canica[] = [];
  private tapitas: Cuerpo[] = [];
  private id = 0;
  private transicion = 0;

  constructor(private dos: boolean, private rand: () => number) {
    this.iniciar(1);
    this.fase = 'preparados';
  }
  private iniciar(n: number) {
    this.ronda = n;
    this.canicas = [];
    this.tapitas = [];
    const total = Math.min(14, 6 + 2 * (n - 1));
    const sitio = (r: number) => {
      const libre = (x: number, y: number) => this.canicas.every(c => distancia(c, { x, y }) >= 10) &&
        this.tapitas.every(c => distancia(c, { x, y }) >= c.r + r + 2);
      for (let i = 0; i < 128; i++) {
        const a = this.rand() * Math.PI * 2;
        const d = Math.sqrt(this.rand()) * (80 - r);
        const x = 160 + d * Math.cos(a), y = 120 + d * Math.sin(a);
        if (libre(x, y)) return { x, y, vx: 0, vy: 0, r };
      }
      for (let y = 50; y <= 190; y += 10) {
        for (let x = 90; x <= 230; x += 10) {
          if (distancia({ x, y }, circulo) <= 80 - r && libre(x, y)) return { x, y, vx: 0, vy: 0, r };
        }
      }
      throw new Error('No hay posición libre para la ronda');
    };
    const totalTapitas = n < 4 ? 0 : Math.min(3, 1 + Math.floor((n - 4) / 2));
    for (let i = 0; i < totalTapitas; i++) this.tapitas.push(sitio(6));
    for (let i = 0; i < total; i++) this.canicas.push({ ...sitio(4), id: ++this.id, dorada: n >= 3 && i === 0 });
    const cupo = Math.ceil(.75 * total) + 2;
    this.tiros = [cupo, this.dos ? cupo : 0];
    this.reponer();
  }
  private reponer() {
    this.fase = 'apuntando';
    this.tirita = tiritaNueva();
    this.angulo = -90;
    this.fuerza = 0;
    this.carga = 0;
  }
  cancelarCarga() {
    this.fuerza = 0;
    this.carga = 0;
  }
  private tirar(e?: Evento[]) {
    if (this.tiros[this.turno - 1] <= 0) return;
    this.tiros[this.turno - 1]--;
    const a = this.angulo * Math.PI / 180;
    const v = 60 + 300 * this.fuerza;
    this.tirita.vx = Math.cos(a) * v;
    this.tirita.vy = Math.sin(a) * v;
    this.fase = 'rodando';
    e?.push({ tipo: 'tiro', x: this.tirita.x, y: this.tirita.y });
  }
  private mover(c: Cuerpo) {
    const v = rapidez(c);
    const f = v === 0 ? 0 : Math.max(0, 1 - 120 * sub / v);
    c.vx *= f;
    c.vy *= f;
    c.x += c.vx * sub;
    c.y += c.vy * sub;
  }
  private borde(c: Cuerpo) {
    const x = clamp(c.x, 8 + c.r, 312 - c.r), y = clamp(c.y, 24 + c.r, 232 - c.r);
    const choque = (c.x - x) * c.vx > 0 || (c.y - y) * c.vy > 0;
    if ((c.x - x) * c.vx > 0) c.vx *= -.7;
    if ((c.y - y) * c.vy > 0) c.vy *= -.7;
    c.x = x;
    c.y = y;
    return choque;
  }
  private choque(a: Cuerpo, b: Cuerpo, ma: number, mb: number) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= a.r + b.r || ma + mb === 0) return false;
    const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
    const sep = (a.r + b.r - d) / (ma + mb);
    a.x -= nx * sep * ma;
    a.y -= ny * sep * ma;
    b.x += nx * sep * mb;
    b.y += ny * sep * mb;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn >= 0) return false;
    const impulso = -2 * vn / (ma + mb);
    a.vx -= nx * impulso * ma;
    a.vy -= ny * impulso * ma;
    b.vx += nx * impulso * mb;
    b.vy += ny * impulso * mb;
    return true;
  }
  private liquidar(e: Evento[]) {
    const i = this.turno - 1;
    let multiplicador = 0;
    for (const c of this.canicas) {
      if (!fuera(c)) continue;
      this.puntaje[i] += ++multiplicador * (c.dorada ? 300 : 100);
      e.push({ tipo: 'saca', x: c.x, y: c.y });
    }
    this.canicas = this.canicas.filter(c => !fuera(c));
    if (!fuera(this.tirita)) {
      this.puntaje[i] = Math.max(0, this.puntaje[i] - 50);
      this.aviso = 90;
      e.push({ tipo: 'dano', x: this.tirita.x, y: this.tirita.y });
    }
    if (!this.canicas.length) {
      this.puntaje[0] += 50 * this.tiros[0];
      this.puntaje[1] += 50 * this.tiros[1];
      if (this.dos) this.turno = otro(this.turno);
      this.fase = 'ronda';
      this.transicion = 45;
      e.push({ tipo: 'bono', x: 160, y: 120 });
    } else if (this.tiros[0] + this.tiros[1] === 0) {
      this.fase = 'fin';
    } else {
      if (this.tiros[otro(this.turno) - 1] > 0) this.turno = otro(this.turno);
      this.reponer();
    }
  }
  paso(m: Mandos, e: Evento[]) {
    if (this.aviso > 0) this.aviso--;
    switch (this.fase) {
      case 'ronda':
        if (--this.transicion <= 0) this.iniciar(this.ronda + 1);
        break;
      case 'apuntando':
      case 'cargando': {
        const t = m.teclas(this.turno);
        this.tirita.x = clamp(this.tirita.x + (Number(t.tiene('derecha')) - Number(t.tiene('izquierda'))) * 80 * dt, 20, 300);
        this.angulo = clamp(this.angulo + (Number(t.tiene('abajo')) - Number(t.tiene('arriba'))) * 90 * dt, -160, -20);
        if (this.fase === 'apuntando' && t.pulso('A')) {
          this.fase = 'cargando';
        }
        if (this.fase === 'cargando' && t.solto('A')) this.tirar(e);
        else if (this.fase === 'cargando' && t.tiene('A')) {
          this.carga = (this.carga + 1) % 120;
          this.fuerza = 1 - Math.abs(60 - this.carga) / 60;
        }
        break;
      }
      case 'rodando': {
        const moviles = [this.tirita, ...this.canicas];
        const cuerpos = [...moviles, ...this.tapitas];
        const inv = (i: number) => i === 0 ? 1 / 1.5 : i < moviles.length ? 1 : 0;
        for (let s = 0; s < 4; s++) {
          for (const c of moviles) this.mover(c);
          for (let i = 0; i < moviles.length; i++) {
            const a = cuerpos[i];
            for (let j = i + 1; j < cuerpos.length; j++) {
              if (this.choque(a, cuerpos[j], inv(i), inv(j))) e.push({ tipo: 'choque', x: a.x, y: a.y });
            }
          }
          for (const c of moviles) if (this.borde(c)) e.push({ tipo: 'choque', x: c.x, y: c.y });
        }
        if (moviles.every(c => rapidez(c) < 2)) {
          for (const c of moviles) c.vx = c.vy = 0;
          this.liquidar(e);
        }
        break;
      }
    }
  }
  estado() {
    return {
      fase: this.fase, ronda: this.ronda, turno: this.turno, tiros: [...this.tiros], puntaje: [...this.puntaje],
      fuerza: this.fuerza, angulo: this.angulo, tirita: { ...this.tirita }, circulo: { ...circulo },
      canicas: this.canicas.map(c => ({ ...c, fuera: fuera(c) })),
      tapitas: this.tapitas.map(({ x, y, r }) => ({ x, y, r })),
    };
  }
  fixture(nombre: string, ...args: unknown[]) {
    const [x, a, p] = args;
    if (nombre === 'tirar' && typeof x === 'number' && typeof a === 'number' && typeof p === 'number' &&
      (this.fase === 'apuntando' || this.fase === 'cargando')) {
      this.tirita.x = clamp(x, 20, 300);
      this.angulo = clamp(a, -160, -20);
      this.fuerza = clamp(p, 0, 1);
      this.tirar();
    } else if (nombre === 'canicas' && Array.isArray(x)) {
      this.canicas = [];
      for (const par of x) if (Array.isArray(par) && typeof par[0] === 'number' && typeof par[1] === 'number') {
        this.canicas.push({ x: par[0], y: par[1], r: 4, vx: 0, vy: 0, id: ++this.id, dorada: this.ronda >= 3 && this.canicas.length === 0 });
      }
    } else if (nombre === 'ronda' && typeof x === 'number' && x >= 1 && Number.isInteger(x)) this.iniciar(x);
  }
}
