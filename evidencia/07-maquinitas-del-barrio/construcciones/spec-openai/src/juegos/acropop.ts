import { clamp, dt, otro, type Evento, type FaseSistema, type Jugador, type Mandos } from '../core';

type Fase = FaseSistema | 'esperando' | 'jugando' | 'oleada';
const colores = ['rojo', 'azul', 'amarillo'] as const;
type Color = typeof colores[number];
type Globo = { id: number; x: number; y: number; color: Color; pesado: boolean; impactos: number; base: number; edad: number; quieto: number; contacto: boolean };
const superficie = 216;
const cadena = () => ({ racha: 1, color: null as Color | null, cuenta: 0 });

export class AcroPop {
  readonly cartucho = 'acropop';
  fase: Fase = 'preparados';
  oleada = 1;
  turno: Jugador = 1;
  puntaje = [0, 0];
  private vidas: number[];
  private extras = [0, 0];
  private cadenas = [cadena(), cadena()];
  private reventados = 0;
  private publico = 10;
  private lonaX = 160;
  private acrobata = { x: 160, y: superficie, vx: 0, vy: 0, enLona: true };
  private globos: Globo[] = [];
  private nubes: { x: number; y: number }[] = [];
  private nacimientos = 0;
  private siguiente = 0;
  private transicion = 0;
  private id = 0;

  constructor(dos: boolean, private rand: () => number) {
    this.vidas = [3, dos ? 3 : 0];
    this.siguiente = this.intervalo;
  }
  private get ancho() { return this.oleada < 4 ? 48 : this.oleada < 7 ? 40 : 32; }
  private get cuota() { return 12 + 4 * (this.oleada - 1); }
  private get intervalo() { return Math.round(60 * Math.max(.6, 1.6 - .1 * (this.oleada - 1))); }
  private get velocidad() { return Math.min(45, 18 + 3 * (this.oleada - 1)); }
  private get i() { return this.turno - 1; }

  private enLona() {
    this.acrobata = { x: this.lonaX, y: superficie, vx: 0, vy: 0, enLona: true };
    this.cadenas[this.i] = cadena();
    this.fase = 'esperando';
  }
  private lanzar() {
    this.acrobata = { x: this.lonaX, y: superficie, vx: 0, vy: -420, enLona: false };
    this.fase = 'jugando';
  }
  private nube() { return { x: -12, y: 60 + this.rand() * 80 }; }
  private iniciar(n: number) {
    this.oleada = n;
    this.reventados = 0;
    this.publico = 10;
    this.globos = [];
    this.nubes = n >= 5 ? [this.nube()] : [];
    this.nacimientos = 0;
    this.siguiente = this.intervalo;
    this.enLona();
  }
  private globo(x: number, y: number, color: Color, pesado: boolean, quieto = 0) {
    this.globos.push({ id: ++this.id, x, y, color, pesado, impactos: 0, base: x, edad: 0, quieto, contacto: false });
  }
  private sumar(p: number, e: Evento[]) {
    const i = this.i;
    this.puntaje[i] += p;
    const umbrales = [5000, 15000];
    while (this.extras[i] < umbrales.length && this.puntaje[i] >= umbrales[this.extras[i]]) {
      this.extras[i]++;
      this.vidas[i] = Math.min(5, this.vidas[i] + 1);
      e.push({ tipo: 'bono', x: this.acrobata.x, y: this.acrobata.y - 12 });
    }
  }
  private perder(e: Evento[]) {
    e.push({ tipo: 'dano', x: this.acrobata.x, y: Math.min(224, this.acrobata.y) });
    this.vidas[this.i]--;
    this.cadenas[this.i] = cadena();
    if (this.vidas[otro(this.turno) - 1] > 0) this.turno = otro(this.turno);
    if (this.vidas[this.i] === 0) this.fase = 'fin';
    else this.enLona();
  }
  paso(m: Mandos, e: Evento[]) {
    if (this.fase === 'oleada') {
      if (--this.transicion <= 0) this.iniciar(this.oleada + 1);
      return;
    }
    if (this.fase !== 'esperando' && this.fase !== 'jugando') return;
    const t = m.teclas(this.turno);
    const dx = m.puntero === null ? (Number(t.tiene('derecha')) - Number(t.tiene('izquierda'))) * 280 * dt :
      clamp(m.puntero - this.lonaX, -600 * dt, 600 * dt);
    this.lonaX = clamp(this.lonaX + dx, this.ancho / 2, 320 - this.ancho / 2);
    const a = this.acrobata;
    if (a.enLona) {
      a.x = this.lonaX;
      if (t.pulso('A')) {
        this.lanzar();
        e.push({ tipo: 'salto', x: a.x, y: a.y });
      }
    } else {
      const antes = a.y;
      a.x += a.vx * dt;
      a.y += (a.vy + 260 * dt) * dt;
      a.vy += 520 * dt;
      if (a.x < 14 || a.x > 306) {
        a.x = clamp(a.x, 14, 306);
        a.vx = a.x === 14 ? Math.abs(a.vx) : -Math.abs(a.vx);
      }
      if (a.y < 30) {
        a.y = 30;
        a.vy = Math.abs(a.vy) * .6;
      }
      const off = (a.x - this.lonaX) / (this.ancho / 2);
      if (a.vy > 0 && antes <= superficie && a.y >= superficie && Math.abs(off) <= 1) {
        a.y = superficie;
        a.vy = -(420 + 5 * Math.min(this.oleada - 1, 4));
        a.vx = clamp(.35 * a.vx + 170 * off, -220, 220);
        if (Math.abs(off) < .08 && Math.abs(a.vx) < 1) a.vx = this.rand() < .5 ? -20 : 20;
        this.cadenas[this.i] = cadena();
        e.push({ tipo: 'rebote', x: a.x, y: a.y });
      }
    }
    for (const nube of this.nubes) {
      nube.x += 40 * dt;
      if (nube.x > 332) Object.assign(nube, this.nube());
      if (!a.enLona && Math.abs(a.x - nube.x) <= 18 && Math.abs(a.y - 10 - nube.y) <= 15) {
        if (a.vy !== 120 && a.vy < 120) e.push({ tipo: 'golpe', x: a.x, y: a.y - 10 });
        a.vy = 120;
      }
    }
    if (--this.siguiente <= 0) {
      this.nacimientos++;
      this.globo(24 + 272 * this.rand(), 244, colores[Math.floor(3 * this.rand())], this.oleada >= 3 && this.nacimientos % 6 === 0);
      this.siguiente = this.intervalo;
    }
    for (const g of this.globos) {
      if (g.quieto > 0) g.quieto--;
      else {
        g.y -= this.velocidad * dt;
        g.x = g.base + 6 * Math.sin(++g.edad * Math.PI / 60);
      }
      if (g.y + 6 < 30) {
        this.publico = Math.max(0, this.publico - 1);
        e.push({ tipo: 'escape', x: g.x, y: 31 });
        continue;
      }
      const toca = !a.enLona && Math.abs(g.x - a.x) <= 11 && g.y >= a.y - 29 && g.y <= a.y + 6;
      if (toca && !g.contacto) {
        g.impactos++;
        if (g.impactos === (g.pesado ? 2 : 1)) {
          const c = this.cadenas[this.i];
          let p = (g.pesado ? 30 : 10) * c.racha;
          c.racha = Math.min(8, c.racha + 1);
          c.cuenta = c.color === g.color ? c.cuenta + 1 : 1;
          c.color = g.color;
          if (c.cuenta % 3 === 0) {
            p += 50;
            e.push({ tipo: 'bono', x: g.x, y: g.y });
          }
          this.sumar(p, e);
          this.reventados++;
          e.push({ tipo: 'pop', x: g.x, y: g.y });
        } else e.push({ tipo: 'golpe', x: g.x, y: g.y });
      }
      g.contacto = toca;
      if (this.reventados >= this.cuota) break;
    }
    this.globos = this.globos.filter(g => g.y + 6 >= 30 && g.impactos < (g.pesado ? 2 : 1));
    if (this.reventados >= this.cuota) {
      this.globos = [];
      this.sumar(100 * this.vidas[this.i], e);
      this.fase = 'oleada';
      this.transicion = 45;
      e.push({ tipo: 'fase', x: 160, y: 108 });
    } else if (this.publico === 0 || a.y >= 240) {
      if (this.publico === 0) this.publico = 10;
      this.perder(e);
    }
  }

  estado() {
    const c = this.cadenas[this.i];
    return {
      fase: this.fase, oleada: this.oleada, cuota: this.cuota, reventados: this.reventados, publico: this.publico,
      vidas: [...this.vidas], turno: this.turno, puntaje: [...this.puntaje], racha: c.racha,
      colorSeguido: { color: c.color, cuenta: c.cuenta },
      lona: { x: this.lonaX, ancho: this.ancho }, acrobata: { ...this.acrobata },
      globos: this.globos.map(({ id, x, y, color, pesado, impactos }) => ({ id, x, y, color, pesado, impactos })),
      nubes: this.nubes.map(n => ({ ...n })),
    };
  }

  fixture(nombre: string, ...args: unknown[]) {
    const [x, y, color, pesado] = args;
    switch (nombre) {
      case 'lanzarCentro': this.lanzar(); break;
      case 'globo':
        if (typeof x === 'number' && typeof y === 'number' && (color === 'rojo' || color === 'azul' || color === 'amarillo')) {
          this.globo(x, y, color, pesado === true, 60);
          this.acrobata = { x, y: y + 25, vx: 0, vy: -120, enLona: false };
          this.fase = 'jugando';
        }
        break;
      case 'escape': this.globo(24, 25, 'rojo', false); break;
      case 'cuota': if (typeof x === 'number') this.reventados = clamp(this.cuota - x, 0, this.cuota); break;
      case 'oleada': if (typeof x === 'number' && Number.isInteger(x) && x > 0) this.iniciar(x); break;
      case 'puntaje':
        if (typeof x === 'number') {
          this.puntaje[this.i] = Math.max(0, x);
          this.extras[this.i] = Math.max(this.extras[this.i], x >= 15000 ? 2 : x >= 5000 ? 1 : 0);
        }
        break;
    }
  }
}
