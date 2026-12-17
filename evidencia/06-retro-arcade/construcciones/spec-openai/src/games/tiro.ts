import { banda, cartel, disco, forma, texto, trazo } from '../core/dibujo.ts';
import { clamp, type Emitir, type Juego, type Preferencias, type Punto } from '../core/types.ts';

type Fase = 'INTRO_COMPANION' | 'SPAWN' | 'FLYING' | 'HIT_FALL' | 'FLY_AWAY' | 'COMPANION_RETRIEVE'
  | 'COMPANION_SHRUG' | 'NEXT_WAVE' | 'LEVEL_RESULT' | 'NEXT_LEVEL' | 'GAME_OVER';
type Pato = Punto & {
  id: number; vivo: boolean; estado: 'volando' | 'cayendo' | 'huyendo' | 'fuera';
  vx: number; vy: number; fase: number; edad: number;
};
const plan = [2, 2, 1, 1, 2, 2];
const limites = { left: 32, right: 768, top: 100, bottom: 365 };

export class Tiro implements Juego {
  pausado = false;
  puntaje = 0;
  private fase: Fase = 'INTRO_COMPANION';
  private nivel = 1;
  private patosNivel = 0;
  private aciertos = 0;
  private balas = 3;
  private tiempo = 600;
  private destello = 0;
  private patos: Pato[] = [];
  private reloj = 66;
  private ola = 0;
  private id = 0;
  private impactos = 0;
  private mira: Punto | null = null;
  private efecto: Punto | null = null;
  private cola: Punto[] = [];

  constructor(private readonly sonar: Emitir, private readonly azar: () => number) {}

  get terminado() { return this.fase === 'GAME_OVER'; }
  get apuntando() { return this.fase === 'FLYING' && !this.pausado; }
  private get umbral() { return Math.min(9, 5 + this.nivel); }
  private get duracion() { return Math.max(300, 600 - 30 * (this.nivel - 1)); }

  estado() {
    return {
      fase: this.fase, nivel: this.nivel, umbral: this.umbral, patosNivel: this.patosNivel, aciertos: this.aciertos,
      balas: this.balas, tiempoRestante: this.tiempo / 60, puntaje: this.puntaje, destello: this.destello > 0,
      patos: this.patos.map(({ id, x, y, vivo, estado }) => ({ id, x, y, vivo, estado })),
    };
  }

  destroy() { this.limpiarEntrada(); }

  limpiarEntrada() {
    this.cola = [];
    this.mira = null;
  }

  apuntar(p: Punto | null) { this.mira = p; }

  disparar(x: number, y: number) {
    if (!this.apuntando || this.cola.length >= this.balas || !Number.isFinite(x) || !Number.isFinite(y)) return;
    this.cola.push({ x, y });
  }

  private entrar(fase: Fase, tiempo = 0) {
    this.fase = fase;
    this.reloj = tiempo;
  }

  private preparar() {
    this.patos = [];
    this.balas = 3;
    this.tiempo = this.duracion;
    this.impactos = 0;
    this.entrar('SPAWN', 18);
  }

  private lanzar() {
    const n = plan[this.ola++];
    this.patosNivel += n;
    this.patos = Array.from({ length: n }, (_, i) => {
      const sentido = (this.ola + i) % 2 ? 1 : -1;
      return {
        id: ++this.id, x: (sentido > 0 ? 140 : 660) + (this.azar() - .5) * 65, y: 302 + this.azar() * 47,
        vx: sentido * (1.6 + this.azar() * .7), vy: -(.6 + this.azar() * .65),
        vivo: true, estado: 'volando', fase: this.azar() * Math.PI * 2, edad: 0,
      };
    });
    this.entrar('FLYING');
  }

  private resolverDisparos() {
    for (const p of this.cola) {
      this.efecto = p;
      this.destello = 2;
      this.balas--;
      this.sonar('tiro');
      for (let i = this.patos.length - 1; i >= 0; i--) {
        const pato = this.patos[i];
        if (!pato.vivo || ((p.x - pato.x) / 22) ** 2 + ((p.y - pato.y) / 14) ** 2 > 1) continue;
        pato.vivo = false;
        pato.estado = 'cayendo';
        pato.edad = 0;
        pato.vx *= .53;
        pato.vy = -2;
        this.aciertos++;
        this.impactos++;
        this.puntaje += 100;
        this.sonar('acierto');
        break;
      }
    }
    this.cola = [];
  }

  private animarPatos() {
    for (const p of this.patos) {
      if (p.estado === 'fuera') continue;
      p.edad++;
      if (p.estado === 'volando') {
        if (p.edad % 41 === 0) {
          p.vx += (this.azar() - .5) * 2.4;
          p.vy += (this.azar() - .5) * 3;
        }
        p.vx += .06 * Math.sin(p.edad / 13 + p.fase);
        p.vy += .14 * Math.sin(p.edad / 16 + p.fase);
        const max = Math.min(5, 2.3 + .2 * (this.nivel - 1));
        const rapidez = Math.hypot(p.vx, p.vy);
        const nueva = clamp(rapidez, max * .57, max);
        if (rapidez) {
          p.vx *= nueva / rapidez;
          p.vy *= nueva / rapidez;
        } else {
          p.vx = max * .57;
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < limites.left || p.x > limites.right) {
          p.x = 2 * clamp(p.x, limites.left, limites.right) - p.x;
          p.vx *= -1;
        }
        if (p.y < limites.top || p.y > limites.bottom) {
          p.y = 2 * clamp(p.y, limites.top, limites.bottom) - p.y;
          p.vy *= -1;
        }
      } else if (p.estado === 'cayendo') {
        p.vy += .42;
        p.y += p.vy;
        p.x = clamp(p.x + p.vx, 18, 782);
        if (p.y >= 458) p.estado = 'fuera';
      } else {
        p.y += p.vy;
        p.x = clamp(p.x + p.vx * .6, 24, 776);
        if (p.y <= -24) {
          p.estado = 'fuera';
          p.vivo = false;
        }
      }
    }
  }

  private huida() {
    for (const p of this.patos) {
      if (!p.vivo) continue;
      p.estado = 'huyendo';
      p.vy = -7.5;
    }
    this.entrar('FLY_AWAY', 60);
    this.sonar('fallo');
  }

  update() {
    if (this.pausado || this.terminado) return;
    if (this.destello) this.destello--;
    switch (this.fase) {
      case 'INTRO_COMPANION':
        if (--this.reloj <= 0) this.preparar();
        break;
      case 'SPAWN':
        if (--this.reloj <= 0) this.lanzar();
        break;
      case 'FLYING':
        this.resolverDisparos();
        this.tiempo--;
        if (this.balas && this.tiempo) this.animarPatos();
        // Si quedan balas, la última caída cierra la oleada al aterrizar.
        if (!this.balas || !this.tiempo || this.patos.every(p => p.estado === 'fuera')) {
          if (this.impactos) this.entrar('HIT_FALL');
          else this.huida();
        }
        break;
      case 'HIT_FALL':
        this.animarPatos();
        if (!this.patos.some(p => p.estado === 'cayendo')) this.entrar('COMPANION_RETRIEVE', 36);
        break;
      case 'COMPANION_RETRIEVE':
        this.animarPatos();
        if (--this.reloj <= 0) {
          if (this.patos.some(p => p.vivo)) this.huida();
          else this.entrar('NEXT_WAVE', 12);
        }
        break;
      case 'FLY_AWAY':
        this.animarPatos();
        if (--this.reloj <= 0 || this.patos.every(p => p.estado === 'fuera')) {
          this.entrar('COMPANION_SHRUG', 36);
          this.sonar('buho');
        }
        break;
      case 'COMPANION_SHRUG':
        if (--this.reloj <= 0) this.entrar('NEXT_WAVE', 12);
        break;
      case 'NEXT_WAVE':
        if (--this.reloj <= 0) {
          if (this.patosNivel < 10) this.preparar();
          else this.entrar('LEVEL_RESULT', 60);
        }
        break;
      case 'LEVEL_RESULT':
        if (--this.reloj <= 0) {
          if (this.aciertos >= this.umbral) {
            this.entrar('NEXT_LEVEL', 30);
            this.sonar('premio');
          } else {
            this.entrar('GAME_OVER');
            this.sonar('fallo');
          }
        }
        break;
      case 'NEXT_LEVEL':
        if (--this.reloj <= 0) {
          this.nivel++;
          this.ola = this.aciertos = this.patosNivel = 0;
          this.preparar();
        }
        break;
    }
  }

  render(c: CanvasRenderingContext2D, prefs: Preferencias) {
    const cielo = c.createLinearGradient(0, 62, 0, 455);
    cielo.addColorStop(0, '#352844');
    cielo.addColorStop(.67, '#a55968');
    cielo.addColorStop(1, '#e89a78');
    c.fillStyle = cielo;
    c.fillRect(0, 0, 800, 600);
    disco(c, 654, 238, 63, '#ffc087');
    for (let y = 221; y < 306; y += 14) trazo(c, 557, y, 754, y, 3, '#a5596857');
    forma(c, [[0, 399], [75, 297], [166, 322], [232, 278], [368, 379], [498, 307], [621, 385], [800, 328],
      [800, 600], [0, 600]], '#583b58');
    forma(c, [[0, 414], [119, 371], [258, 415], [403, 370], [563, 408], [697, 354], [800, 403], [800, 600], [0, 600]], '#403449');
    for (const p of this.patos) {
      if (p.estado !== 'fuera') this.pato(c, p, prefs.reducirMovimiento);
    }
    if (this.fase === 'INTRO_COMPANION') {
      const edad = 66 - this.reloj;
      const y = edad < 24 ? 178 + edad * 10.1 : edad < 48 ? 420 : 420 + (edad - 48) * 5.5;
      this.bruma(c, y, edad < 24 ? 0 : edad < 36 ? -1 : 1, edad < 24);
    } else if (this.fase === 'SPAWN') {
      this.bruma(c, 459 - Math.sin(this.reloj / 18 * Math.PI) * 43, this.ola % 2 ? 1 : -1, false);
    } else if (this.fase === 'COMPANION_RETRIEVE' || this.fase === 'COMPANION_SHRUG') {
      this.bruma(c, 419, 0, this.fase === 'COMPANION_SHRUG');
      if (this.fase === 'COMPANION_RETRIEVE') {
        for (let i = 0; i < this.impactos; i++) {
          this.pato(c, { id: i, x: 360 + i * 75, y: 407, vx: 1, vy: 0, estado: 'volando', vivo: false, fase: 0, edad: 0 }, true);
        }
      }
    }
    c.fillStyle = '#24293e';
    c.fillRect(0, 455, 800, 145);
    for (let i = 0; i < 65; i++) {
      const x = (i * 131 + 18) % 800;
      const y = 460 + (i * 21) % 127;
      forma(c, [[x - 2, y + 4], [x - 7, y - 21 - i % 21], [x + 3, y - 8], [x + 13, y - 16], [x + 7, y + 6]],
        i % 3 === 0 ? '#6b505b' : '#404451');
    }
    banda(c, 'Galería Alada', `PUNTOS ${this.puntaje}   NIVEL ${this.nivel}   ${this.aciertos}/${this.umbral}`, '#ffc49b');
    c.fillStyle = '#141b2c';
    c.fillRect(22, 511, 756, 67);
    texto(c, `BALAS ${this.balas}/3`, 39, 530, 18, '#ffd6a8');
    texto(c, `META ${this.umbral}/10  ·  EN VUELO ${this.patosNivel}/10`, 400, 553, 16, '#f6cbbb', 'center');
    texto(c, `TIEMPO ${Math.ceil(this.tiempo / 60)} s`, 758, 530, 18, '#ffd6a8', 'right');
    if (prefs.detalles) {
      for (let i = 0; i < this.aciertos; i++) {
        const x = 341 + i * 13;
        forma(c, [[x - 4, 526], [x + 3, 517], [x + 5, 521], [x, 528]], '#fab97c');
      }
    }

    if (this.fase === 'INTRO_COMPANION') texto(c, `BRUMA · META DEL NIVEL: ${this.umbral} DE 10`, 400, 88, 21, '#fff2cb', 'center');
    if (this.fase === 'FLY_AWAY') texto(c, 'FLY AWAY · ¡SE ESCAPAN!', 400, 88, 23, '#fff2cb', 'center');
    if (this.fase === 'COMPANION_RETRIEVE') texto(c, 'Bruma recoge las piezas', 400, 483, 21, '#ffdfa8', 'center');
    if (this.fase === 'COMPANION_SHRUG') texto(c, 'Bruma se encoge de alas', 400, 483, 21, '#ffdfa8', 'center');
    if (this.fase === 'LEVEL_RESULT') cartel(c, 'Resultado del nivel', `${this.aciertos} de 10 capturados · Meta: ${this.umbral}`);
    if (this.fase === 'NEXT_LEVEL') cartel(c, '¡Nivel superado!', `Próxima meta: ${Math.min(9, this.umbral + 1)} de 10`);

    if (this.mira && this.apuntando && this.mira.y >= 72 && this.mira.y <= 392) this.reticula(c, this.mira, false);
    if (this.destello && this.efecto) {
      if (!prefs.reducirDestellos) {
        c.fillStyle = '#fff';
        c.fillRect(0, 0, 800, 600);
      }
      this.reticula(c, this.efecto, true);
    }
  }

  private reticula(c: CanvasRenderingContext2D, p: Punto, impacto: boolean) {
    c.beginPath();
    c.arc(p.x, p.y, impacto ? 15 : 11, 0, Math.PI * 2);
    c.lineWidth = 4;
    c.strokeStyle = '#231a35';
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = impacto ? '#fbbc82' : '#fff2cb';
    c.stroke();
    trazo(c, p.x - 7, p.y, p.x + 7, p.y, 2, c.strokeStyle);
    trazo(c, p.x, p.y - 7, p.x, p.y + 7, 2, c.strokeStyle);
  }

  private pato(c: CanvasRenderingContext2D, p: Pato, reducido: boolean) {
    c.save();
    c.translate(p.x, p.y);
    if (p.estado === 'cayendo') c.rotate(p.edad * .22);
    c.scale(p.vx < 0 ? -1 : 1, 1);
    c.fillStyle = '#392a44';
    c.beginPath();
    c.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(-3, 1, 16, 10, 0, 0, Math.PI * 2);
    c.fillStyle = p.id % 2 ? '#76c3b4' : '#d49e76';
    c.fill();
    const ala = reducido ? 4 : 5 + 6 * Math.sin(p.edad * .51 + p.fase);
    forma(c, [[-10, -2], [-6, -ala], [4, -2], [1, 5]], '#f6daa1');
    disco(c, 10, -5, 7, '#e9ca92');
    disco(c, 12, -6, 2, '#332840');
    forma(c, [[15, -5], [21, -3], [15, 0]], '#fa9f77');
    c.restore();
  }

  private bruma(c: CanvasRenderingContext2D, y: number, mirada: number, alas: boolean) {
    c.save();
    c.translate(400, y);
    const alto = alas ? -35 : 12;
    forma(c, [[-18, -15], [-57, alto], [-44, 14], [-20, 28]], '#966147');
    forma(c, [[18, -15], [57, alto], [44, 14], [20, 28]], '#966147');
    trazo(c, -12, 27, -13, 37, 5, '#e4a76d');
    trazo(c, 12, 27, 13, 37, 5, '#e4a76d');
    disco(c, 0, 3, 33, '#733f42');
    disco(c, 0, -3, 29, '#d49b61');
    disco(c, 0, 13, 13, '#af7351');
    trazo(c, -8, 13, 8, 13, 2, '#75484b');
    for (const x of [-12, 12]) {
      disco(c, x + mirada * 3, -10, 10, '#503a4a');
      disco(c, x + mirada * 5, -10, 6, '#fadd99');
      disco(c, x + mirada * 6, -10, 3, '#2e2941');
    }
    forma(c, [[-6, -2], [6, -2], [0, 7]], '#783e40');
    c.restore();
  }
}
