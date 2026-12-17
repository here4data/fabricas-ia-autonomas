import { Circo, impulso } from '../games/circo.ts';
import { Pinball } from '../games/pinball.ts';
import { Tiro } from '../games/tiro.ts';
import { AudioArcade } from './audio.ts';
import { Reloj } from './clock.ts';
import { cartel, disco, forma, texto, trazo } from './dibujo.ts';
import { accionTecla, Input } from './input.ts';
import type { Arcade, APIJuego } from './observable.ts';
import { Records } from './records.ts';
import { mulberry32, semilla } from './rng.ts';
import { ids, type Accion, type Emitir, type Id, type Juego, type Preferencias, type Punto, type Rect } from './types.ts';
import { ajustar, puntoLogico } from './viewport.ts';

const juegos = {
  circo: {
    nombre: 'Circus Reimagined', lema: 'CARPA DE PAPEL / EQUILIBRIO', color: '#ffad9b',
    controles: 'A/D, ←/→ o puntero: mover · Espacio o clic: girar · En táctil: arrastra o usa los botones.',
    ayuda: 'Alinea el extremo libre con el acróbata que cae. Cerca de la punta, el salto es más alto. Globos: rojo 10, azul 5, crema 2. Una fila roja completa da una vida (máximo 9); limpia las tres filas para subir de nivel.',
  },
  pinball: {
    nombre: 'Retro Space Pinball', lema: 'OBSERVATORIO DE MAREAS / ÓRBITA', color: '#8ce5d9',
    controles: 'Z/← y M/→: flippers · ↓ o Espacio: mantener y soltar el émbolo · T: tilt.',
    ayuda: 'Bumper: 100 puntos por impacto. Cruza A, B y C hacia arriba para duplicar los puntos hasta el drenaje. Los demás elementos no puntúan. Tilt bloquea flippers y puntos durante 2 s; se recarga cada 5 s.',
  },
  tiro: {
    nombre: 'Galería Alada', lema: 'PRADERA DE LATÓN / PUNTERÍA', color: '#ffc49b',
    controles: 'Mueve el puntero para apuntar; haz clic o toca el pato para disparar.',
    ayuda: 'Cada oleada comparte tres balas. Cada pato vale 100 puntos. De diez patos por nivel, captura al menos 6 en el primero, luego 7, 8 y 9. El reloj corre solo durante el vuelo. Bruma recoge las piezas.',
  },
};
const items = ids.map((juego, i) => ({ juego, x: 120, y: 160 + 104 * i, w: 560, h: 82 }));
const general = '↑/↓ y Enter, clic o toque para abrir · Esc: menú · U: silenciar';

const dom = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const elemento = document.querySelector<T>(selector);
  if (!elemento) throw new Error(`Falta un elemento de Retro Arcade: ${selector}`);
  return elemento;
};
const testid = <T extends HTMLElement = HTMLElement>(id: string) => dom<T>(`[data-testid="${id}"]`);
const dentro = (r: Rect, p: Punto) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;

export class Hub {
  private readonly canvas = testid<HTMLCanvasElement>('pantalla');
  private readonly c: CanvasRenderingContext2D;
  private readonly btnMenu = testid<HTMLButtonElement>('btn-menu');
  private readonly btnMute = testid<HTMLButtonElement>('btn-mute');
  private readonly btnPausa = testid<HTMLButtonElement>('btn-pausa');
  private readonly btnReiniciar = testid<HTMLButtonElement>('btn-reiniciar');
  private readonly btnAyuda = testid<HTMLButtonElement>('btn-ayuda');
  private readonly ayuda = testid('ayuda');
  private readonly destellos = testid<HTMLInputElement>('opt-destellos');
  private readonly movimiento = testid<HTMLInputElement>('opt-movimiento');
  private readonly mediaTactil = matchMedia('(any-pointer: coarse), (max-width: 580px)');
  private readonly panel = dom('#panel-tactil');
  private readonly prefs: Preferencias = {
    reducirDestellos: true, reducirMovimiento: matchMedia('(prefers-reduced-motion: reduce)').matches, detalles: true,
  };
  private readonly reloj: Reloj;
  private readonly records = new Records(() => localStorage, () => { testid('aviso-almacenamiento').hidden = false; });
  private readonly audio: AudioArcade;
  private readonly entrada = new Input();
  private readonly seed: number;
  private readonly partidas = { circo: 0, pinball: 0, tiro: 0 };
  private activa: Juego | null = null;
  private apiJuego: APIJuego | null = null;
  private pantalla: 'menu' | Id = 'menu';
  private seleccion: 0 | 1 | 2 = 0;
  private pausaPropia = false;
  private tactil = navigator.maxTouchPoints > 0;
  private arrastre: { id: number; origen: Punto; movido: boolean } | null = null;
  private readonly capturas = new Map<number, HTMLElement>();
  private punteroCanvas: number | null = null;
  private omitirClic = false;
  private posicion: Punto | null = null;

  constructor(params: URLSearchParams) {
    const c = this.canvas.getContext('2d');
    if (!c) throw new Error('Canvas 2D no está disponible.');
    this.c = c;
    this.seed = semilla(params);
    this.audio = new AudioArcade(this.seed, aviso => { dom('#aviso-audio').hidden = !aviso; });
    this.reloj = new Reloj(params.get('manual') === '1', () => this.update());
    this.movimiento.checked = this.prefs.reducirMovimiento;
    ajustar(this.canvas, dom('#marco'));
    this.eventos();
    this.actualizarDOM();
    this.render();
    requestAnimationFrame(this.frame);
  }

  observable(): Arcade {
    return {
      estado: () => ({
        pantalla: this.pantalla, seleccion: this.seleccion, records: { ...this.records.valores },
        almacenamiento: this.records.modo, mute: this.audio.mute, reducirDestellos: this.prefs.reducirDestellos,
        reducirMovimiento: this.prefs.reducirMovimiento, simulaciones: this.activa ? 1 : 0, tick: this.reloj.tick,
      }),
      paso: ms => { this.reloj.paso(ms); this.render(); },
      abrir: id => this.abrir(id),
      menu: () => this.menu(),
      menuItems: () => items.map(item => ({ ...item })),
      juego: () => this.apiJuego,
    };
  }

  private actualizarDOM() {
    const id = this.pantalla;
    const juego = id !== 'menu' ? juegos[id] : null;
    this.btnMenu.disabled = !juego;
    this.btnPausa.disabled = !juego || !!this.activa?.terminado;
    this.btnReiniciar.disabled = !juego;
    this.btnAyuda.setAttribute('aria-expanded', String(!this.ayuda.hidden));
    this.btnMute.setAttribute('aria-pressed', String(this.audio.mute));
    this.btnMute.textContent = this.audio.mute ? 'Activar sonido' : 'Silenciar';
    const pausado = !!this.activa?.pausado;
    this.btnPausa.setAttribute('aria-pressed', String(pausado));
    this.btnPausa.textContent = pausado ? 'Reanudar' : 'Pausa';
    dom('#ayuda-titulo').textContent = juego ? `Cómo jugar · ${juego.nombre}` : 'Cómo jugar · Retro Arcade';
    dom('#ayuda-texto').textContent = juego ? `${juego.controles} ${juego.ayuda} Esc: menú. U: silenciar.` : `${general}. Elige una máquina para conocer sus reglas.`;
    dom('#controles').textContent = juego?.controles ?? general;
    this.canvas.setAttribute('aria-label', juego ? `Pantalla de ${juego.nombre}` : 'Selector de juegos Retro Arcade');
    this.actualizarTactil();
    this.cursor();
  }

  private actualizarTactil = () => {
    this.panel.hidden = !(this.tactil || this.mediaTactil.matches) || this.pantalla === 'menu' || this.pantalla === 'tiro';
    dom('#tacto-circo').hidden = this.pantalla !== 'circo';
    dom('#tacto-pinball').hidden = this.pantalla !== 'pinball';
  };

  private liberar() {
    this.entrada.clear();
    this.arrastre = null;
    this.omitirClic ||= this.punteroCanvas !== null;
    this.punteroCanvas = null;
    for (const [id, elemento] of this.capturas) {
      if (elemento.hasPointerCapture(id)) elemento.releasePointerCapture(id);
    }
    this.capturas.clear();
    this.posicion = null;
    if (this.activa instanceof Tiro) this.activa.limpiarEntrada();
    if (this.activa instanceof Pinball) this.activa.limpiarEntrada();
  }

  private salir() {
    this.liberar();
    this.audio.cortar();
    this.activa?.destroy();
    this.activa = this.apiJuego = null;
    this.ayuda.hidden = true;
    this.pausaPropia = false;
  }

  private abrir(id: Id) {
    const indice = ids.indexOf(id);
    if (indice !== 0 && indice !== 1 && indice !== 2) return;
    this.salir();
    this.pantalla = id;
    this.seleccion = indice;
    const sonar: Emitir = s => this.audio.emitir(s);
    const azar = mulberry32(this.seed ^ Math.imul(indice + 1, 0x9e3779b9) ^ Math.imul(this.partidas[id]++, 0x3f2075d1));
    if (id === 'circo') {
      const j = new Circo(sonar);
      this.activa = j;
      this.apiJuego = { estado: () => j.estado(), impulso, fixture: (n, f, i) => j.fixture(n, f, i) };
    } else if (id === 'pinball') {
      const j = new Pinball(sonar);
      this.activa = j;
      this.apiJuego = {
        estado: () => j.estado(), zonaLibre: () => j.zonaLibre(), carrilesPos: () => j.carrilesPos(),
        drenajePos: () => j.drenajePos(), colocarBola: (x, y, vx, vy) => j.colocarBola(x, y, vx, vy),
      };
    } else {
      const j = new Tiro(sonar, azar);
      this.activa = j;
      this.apiJuego = { estado: () => j.estado(), disparar: (x, y) => { if (this.activa === j) j.disparar(x, y); } };
    }
    this.actualizarDOM();
    this.canvas.focus({ preventScroll: true });
  }

  private menu() {
    this.salir();
    this.pantalla = 'menu';
    this.actualizarDOM();
    this.canvas.focus({ preventScroll: true });
  }

  private cambiarPausa() {
    if (this.activa && !this.activa.terminado) {
      this.activa.pausado = this.pausaPropia || !this.ayuda.hidden;
      this.liberar();
      if (this.activa.pausado) this.audio.cortar();
    }
    this.actualizarDOM();
  }

  private perderFoco = () => {
    this.reloj.descartarBrecha();
    if (this.activa && !this.activa.terminado) {
      this.pausaPropia = true;
      this.cambiarPausa();
    } else {
      this.liberar();
      this.audio.cortar();
    }
  };

  private accionesPermitidas() {
    return !!this.activa && !this.activa.pausado && !this.activa.terminado;
  }

  private eventos() {
    this.btnMenu.addEventListener('click', () => this.menu());
    this.btnMute.addEventListener('click', e => {
      this.alternarAudio(e.isTrusted);
      this.devolverFoco(e);
    });
    this.btnPausa.addEventListener('click', e => {
      if (!this.ayuda.hidden) {
        this.ayuda.hidden = true;
        this.pausaPropia = false;
      } else {
        this.pausaPropia = !this.pausaPropia;
      }
      this.cambiarPausa();
      this.devolverFoco(e);
    });
    this.btnReiniciar.addEventListener('click', () => { if (this.pantalla !== 'menu') this.abrir(this.pantalla); });
    this.btnAyuda.addEventListener('click', e => {
      this.ayuda.hidden = !this.ayuda.hidden;
      this.cambiarPausa();
      if (this.ayuda.hidden) this.devolverFoco(e);
    });
    this.destellos.addEventListener('change', () => { this.prefs.reducirDestellos = this.destellos.checked; });
    this.movimiento.addEventListener('change', () => { this.prefs.reducirMovimiento = this.movimiento.checked; });
    const detalles = dom<HTMLInputElement>('#detalles');
    detalles.addEventListener('change', () => { this.prefs.detalles = detalles.checked; });
    this.mediaTactil.addEventListener('change', this.actualizarTactil);
    window.addEventListener('blur', this.perderFoco);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.perderFoco(); });
    document.addEventListener('click', e => {
      if (e.isTrusted && e.target !== this.btnMute) this.audio.gesto();
    }, { capture: true });
    window.addEventListener('keydown', this.tecla);
    window.addEventListener('keyup', e => this.entrada.up(e.code));
    this.eventosCanvas();
    this.eventosTactiles();
  }

  private alternarAudio(gesto: boolean) {
    this.audio.alternar();
    if (!this.audio.mute && gesto) this.audio.gesto();
    this.actualizarDOM();
  }

  private devolverFoco(e: MouseEvent) {
    if (e.detail > 0 && this.accionesPermitidas()) this.canvas.focus({ preventScroll: true });
  }

  private tecla = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) this.menu();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (code === 'KeyU') {
      e.preventDefault();
      if (!e.repeat) this.alternarAudio(e.isTrusted);
      return;
    }
    const nativo = e.target instanceof HTMLElement && e.target.matches('button, input');
    if (nativo && (code === 'Space' || code === 'Enter')) return;
    if (e.isTrusted && !e.repeat) this.audio.gesto();
    if (code.startsWith('Arrow') || code === 'Space') e.preventDefault();
    if (this.pantalla === 'menu') {
      if (code === 'ArrowDown') this.seleccion = this.seleccion === 2 ? 0 : this.seleccion === 0 ? 1 : 2;
      if (code === 'ArrowUp') this.seleccion = this.seleccion === 0 ? 2 : this.seleccion === 2 ? 1 : 0;
      if (code === 'Enter' && !e.repeat) this.abrir(ids[this.seleccion]);
      return;
    }
    const accion = accionTecla(this.pantalla, code);
    if (accion && !e.repeat && this.accionesPermitidas()) this.entrada.down(code, accion);
  };

  private eventosCanvas() {
    this.canvas.addEventListener('pointerdown', e => {
      this.omitirClic = false;
      if (e.button !== 0) return;
      this.punteroCanvas = e.pointerId;
      if (e.isTrusted) this.audio.gesto();
      const p = puntoLogico(this.canvas, e.clientX, e.clientY);
      if (e.pointerType !== 'mouse') {
        this.tactil = true;
        this.actualizarTactil();
        if (p && this.pantalla === 'circo' && this.accionesPermitidas() && !this.arrastre) {
          this.capturar(this.canvas, e.pointerId);
          this.arrastre = { id: e.pointerId, origen: p, movido: false };
        }
      }
    });
    this.canvas.addEventListener('pointermove', e => {
      const p = puntoLogico(this.canvas, e.clientX, e.clientY);
      this.posicion = p;
      if (p && this.pantalla === 'menu') {
        const i = items.findIndex(r => dentro(r, p));
        if (i === 0 || i === 1 || i === 2) this.seleccion = i;
      }
      if (this.activa instanceof Tiro) this.activa.apuntar(p);
      this.cursor();
      if (this.pantalla !== 'circo' || !this.accionesPermitidas()) return;
      if (e.pointerType === 'mouse') {
        this.entrada.puntero = p;
      } else if (this.arrastre?.id === e.pointerId) {
        const rect = this.canvas.getBoundingClientRect();
        const x = p?.x ?? (e.clientX < rect.left ? 0 : e.clientX > rect.right ? 800 : (e.clientX - rect.left) * 800 / rect.width);
        if (Math.hypot(x - this.arrastre.origen.x, (p?.y ?? this.arrastre.origen.y) - this.arrastre.origen.y) > 6) this.arrastre.movido = true;
        if (this.arrastre.movido) this.entrada.puntero = { x, y: p?.y ?? this.arrastre.origen.y };
      }
    });
    const terminarArrastre = (e: PointerEvent) => {
      this.capturas.delete(e.pointerId);
      if (this.punteroCanvas === e.pointerId) {
        this.punteroCanvas = null;
        if (e.type !== 'pointerup') this.omitirClic = true;
      }
      if (this.arrastre?.id === e.pointerId) {
        this.omitirClic ||= this.arrastre.movido;
        this.arrastre = null;
      }
    };
    this.canvas.addEventListener('pointerup', terminarArrastre);
    this.canvas.addEventListener('pointercancel', terminarArrastre);
    this.canvas.addEventListener('lostpointercapture', terminarArrastre);
    this.canvas.addEventListener('pointerleave', () => {
      this.posicion = null;
      if (this.activa instanceof Tiro) this.activa.apuntar(null);
      this.cursor();
    });
    this.canvas.addEventListener('click', e => {
      if (this.omitirClic) { this.omitirClic = false; return; }
      const p = puntoLogico(this.canvas, e.clientX, e.clientY);
      if (!p) return;
      if (this.pantalla === 'menu') {
        const item = items.find(r => dentro(r, p));
        if (item) this.abrir(item.juego);
      } else if (this.accionesPermitidas()) {
        if (this.pantalla === 'circo') this.pulso('canvas', 'girar');
        else if (this.activa instanceof Tiro) this.activa.disparar(p.x, p.y);
      }
    });
  }

  private eventosTactiles() {
    for (const boton of this.panel.querySelectorAll<HTMLButtonElement>('[data-accion]')) {
      const a = boton.dataset.accion;
      if (a !== 'izq' && a !== 'der' && a !== 'girar' && a !== 'cargar' && a !== 'tilt') continue;
      boton.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !this.accionesPermitidas()) return;
        if (e.isTrusted) this.audio.gesto();
        this.capturar(boton, e.pointerId);
        this.entrada.down(`tacto-${e.pointerId}`, a);
      });
      boton.addEventListener('pointerup', e => this.entrada.up(`tacto-${e.pointerId}`));
      boton.addEventListener('pointercancel', e => this.entrada.up(`tacto-${e.pointerId}`, true));
      boton.addEventListener('lostpointercapture', e => {
        this.capturas.delete(e.pointerId);
        this.entrada.up(`tacto-${e.pointerId}`, true);
      });
      boton.addEventListener('click', e => {
        if (e.detail === 0 && this.accionesPermitidas()) this.pulso(`boton-${a}`, a);
      });
    }
  }

  private pulso(fuente: string, a: Accion) {
    this.entrada.down(fuente, a);
    this.entrada.up(fuente);
  }

  private capturar(elemento: HTMLElement, id: number) {
    elemento.setPointerCapture(id);
    this.capturas.set(id, elemento);
  }

  private cursor() {
    const ocultar = this.activa instanceof Tiro && this.activa.apuntando && this.posicion
      && this.posicion.y >= 72 && this.posicion.y <= 392;
    this.canvas.style.cursor = ocultar ? 'none' : this.pantalla === 'menu' ? 'pointer' : '';
  }

  private update() {
    const e = this.entrada.tick();
    if (!this.activa || this.pantalla === 'menu') return;
    const estabaJugando = !this.activa.terminado;
    this.activa.update(e);
    this.records.guardar(this.pantalla, this.activa.puntaje);
    if (estabaJugando && this.activa.terminado) this.actualizarDOM();
    this.cursor();
  }

  private frame = (ahora: number) => {
    this.reloj.frame(ahora);
    this.render();
    requestAnimationFrame(this.frame);
  };

  private render() {
    if (!this.activa) {
      this.dibujarMenu();
      return;
    }
    this.activa.render(this.c, this.prefs);
    if (this.activa.terminado) {
      cartel(this.c, 'Fin de la partida', `${this.activa.puntaje} puntos · Reiniciar o menú`);
    } else if (this.activa.pausado) {
      cartel(this.c, 'Pausa', this.ayuda.hidden ? 'Pulsa Reanudar para continuar.' : 'Cierra la ayuda para volver.');
    }
  }

  private dibujarMenu() {
    const c = this.c;
    const t = this.prefs.reducirMovimiento ? 0 : this.reloj.tick;
    c.fillStyle = '#15263b';
    c.fillRect(0, 0, 800, 600);
    for (let i = 0; i < 76; i++) {
      const x = (111 * i + 13) % 800;
      const y = (113 * i + 43) % 600;
      c.fillStyle = (Math.floor(t / 23) + i) % 9 === 0 ? '#9f896e' : '#334c61';
      c.fillRect(x, y, i % 10 === 0 ? 4 : 2, 2);
    }
    c.strokeStyle = '#536479';
    c.lineWidth = 2;
    c.strokeRect(29, 27, 742, 546);
    texto(c, 'S A L Ó N   D E   F E R I A    /    0 6', 400, 54, 16, '#ffd166', 'center');
    texto(c, 'TALLER DE LA ÚLTIMA LUZ', 400, 99, 42, '#fff2cb', 'center');
    texto(c, 'TRES MÁQUINAS · TRES RÉCORDS', 400, 133, 17, '#a6c2d4', 'center');
    for (const [i, r] of items.entries()) {
      const item = juegos[r.juego];
      const activo = this.seleccion === i;
      c.fillStyle = activo ? '#293a4e' : '#1b2e43';
      c.fillRect(r.x, r.y, r.w, r.h);
      c.strokeStyle = activo ? '#ffd166' : '#557085';
      c.lineWidth = activo ? 3 : 1;
      c.strokeRect(r.x, r.y, r.w, r.h);
      if (activo) {
        const x = r.x - 21 + 4 * Math.sin(t / 9);
        forma(c, [[x - 7, r.y + 31], [x + 6, r.y + 41], [x - 7, r.y + 51]], '#ffd166');
      }
      const x = r.x + 44, y = r.y + 41;
      disco(c, x, y, 25, '#13253a');
      if (i === 0) {
        forma(c, [[x, y - 15], [x + 16, y], [x, y + 15], [x - 16, y]], item.color);
        trazo(c, x - 12, y, x + 12, y, 4, '#813f61');
      } else if (i === 1) {
        disco(c, x, y, 14, item.color);
        trazo(c, x - 19, y + 9, x + 19, y - 9, 3, '#fbca8d');
      } else {
        disco(c, x, y, 16, item.color);
        disco(c, x - 6, y - 3, 5, '#382b43');
        disco(c, x + 6, y - 3, 5, '#382b43');
        forma(c, [[x - 4, y + 4], [x + 4, y + 4], [x, y + 11]], '#a76654');
      }
      texto(c, item.nombre, r.x + 83, r.y + 31, 26, item.color);
      texto(c, item.lema, r.x + 84, r.y + 61, 14, '#b6ccdc');
      texto(c, `RÉCORD ${this.records.valores[r.juego]}`, r.x + r.w - 16, r.y + 60, 15, '#ffd166', 'right');
    }
    texto(c, '↑ ↓  ELEGIR    ·    ENTER / CLIC / TOQUE  ABRIR', 400, 499, 19, '#fff2cb', 'center');
    texto(c, 'Inspirado en mecánicas clásicas de arcade', 400, 542, 15, '#b2c9d9', 'center');
    c.fillStyle = '#07101938';
    for (let y = 0; y < 600; y += 4) c.fillRect(0, y, 800, 1);
  }
}
