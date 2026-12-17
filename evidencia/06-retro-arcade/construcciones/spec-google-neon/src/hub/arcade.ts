import { AudioSynth } from '../core/audio.js';
import { InputManager, mapClientToLogical } from '../core/input.js';
import { SeededRNG } from '../core/rng.js';
import { Scheduler } from '../core/scheduler.js';
import { StorageService } from '../core/storage.js';
import { CircoGame } from '../games/circo/circoGame.js';
import { PinballGame } from '../games/pinball/pinballGame.js';
import { TiroGame } from '../games/tiro/tiroGame.js';
import type {
  ActionId,
  ArcadeAPI,
  EstadoArcade,
  JuegoAPI,
  JuegoId,
  JuegoModulo,
  MenuItemRect,
  PantallaId
} from '../types.js';
import { getHelpHtml, hitTestMenu, MENU_ITEMS, MENU_ORDER, renderMenu } from './menu.js';

export interface ArcadeDomRefs {
  canvas: HTMLCanvasElement;
  header: HTMLElement;
  bottomBar: HTMLElement;
  btnMenu: HTMLButtonElement;
  btnMute: HTMLButtonElement;
  btnPausa: HTMLButtonElement;
  btnReiniciar: HTMLButtonElement;
  btnAyuda: HTMLButtonElement;
  optDestellos: HTMLInputElement;
  optMovimiento: HTMLInputElement;
  panelOpciones: HTMLElement;
  avisoAlmacenamiento: HTMLElement;
  ayudaPanel: HTMLElement;
  ayudaContenido: HTMLElement;
  tactilCirco: HTMLElement;
  tactilPinball: HTMLElement;
  tactilButtons: { element: HTMLButtonElement; action: ActionId }[];
}

export interface ArcadeOptions {
  seed?: number;
  manual?: boolean;
  storage?: StorageService;
  audio?: AudioSynth;
  dom?: ArcadeDomRefs | null;
}

export class ArcadeController {
  private readonly storage: StorageService;
  private readonly audio: AudioSynth;
  private readonly input: InputManager;
  private readonly scheduler: Scheduler;
  private readonly baseSeed: number;
  private readonly dom: ArcadeDomRefs | null;
  private readonly ctx: CanvasRenderingContext2D | null;

  private pantalla: PantallaId = 'menu';
  private seleccion: 0 | 1 | 2 = 0;
  private reducirDestellos = false;
  private reducirMovimiento = false;
  private ayudaAbierta = false;
  private activeGame: JuegoModulo | null = null;
  private mountedCount = 0;
  private gameLaunchCounter = 0;
  private tick = 0;
  private cleanupListeners: (() => void)[] = [];

  constructor(options: ArcadeOptions = {}) {
    this.baseSeed = options.seed ?? 0x51a7c0de;
    this.storage = options.storage ?? new StorageService();
    this.audio = options.audio ?? new AudioSynth();
    this.input = new InputManager();
    this.dom = options.dom ?? null;
    this.ctx = this.dom ? this.dom.canvas.getContext('2d') : null;

    this.scheduler = new Scheduler(Boolean(options.manual), {
      onTick: () => this.onTick(),
      onRender: () => this.render()
    });

    if (this.dom) {
      this.bindDomEvents(this.dom);
      this.syncDomState();
      this.updateCanvasSize();
    }
  }

  public start(): void {
    this.render();
    this.scheduler.start();
  }

  public destroy(): void {
    this.scheduler.stop();
    this.unmountActiveGame();
    this.audio.stopAllActiveNodes();
    for (const fn of this.cleanupListeners) fn();
    this.cleanupListeners = [];
  }

  private unmountActiveGame(): void {
    if (this.activeGame) {
      this.activeGame.destroy();
      this.activeGame = null;
      this.mountedCount = Math.max(0, this.mountedCount - 1);
    }
  }

  public abrir(j: JuegoId): void {
    this.unmountActiveGame();
    this.audio.stopAllActiveNodes();
    this.input.setPantalla(j);
    this.pantalla = j;
    const idx = MENU_ORDER.indexOf(j);
    if (idx === 0 || idx === 1 || idx === 2) {
      this.seleccion = idx;
    }

    const gameSeed = (this.baseSeed ^ Math.imul(++this.gameLaunchCounter, 0x9e3779b1)) >>> 0;
    const rng = new SeededRNG(gameSeed);
    const onScore = (score: number) => {
      this.storage.recordScore(j, score);
      this.syncStorageNotice();
    };

    if (j === 'circo') {
      this.activeGame = new CircoGame(this.audio, rng, onScore);
    } else if (j === 'pinball') {
      this.activeGame = new PinballGame(this.audio, rng, onScore);
    } else {
      this.activeGame = new TiroGame(this.audio, rng, onScore);
    }
    this.mountedCount += 1;
    this.syncDomState();
    this.updateCanvasSize();
    this.render();
  }

  public menu(): void {
    this.unmountActiveGame();
    this.audio.stopAllActiveNodes();
    this.input.setPantalla('menu');
    this.pantalla = 'menu';
    this.ayudaAbierta = false;
    this.syncDomState();
    this.updateCanvasSize();
    this.render();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.syncDomState();
  }

  public togglePause(): void {
    if (!this.activeGame) return;
    this.activeGame.togglePause();
    this.syncDomState();
    this.render();
  }

  public restartGame(): void {
    if (!this.activeGame) return;
    this.input.releaseAll();
    this.audio.stopAllActiveNodes();
    this.activeGame.reset();
    this.syncDomState();
    this.render();
  }

  public toggleHelp(): void {
    this.ayudaAbierta = !this.ayudaAbierta;
    this.syncDomState();
  }

  public setReducirDestellos(val: boolean): void {
    this.reducirDestellos = Boolean(val);
    this.syncDomState();
    this.render();
  }

  public setReducirMovimiento(val: boolean): void {
    this.reducirMovimiento = Boolean(val);
    this.syncDomState();
    this.render();
  }

  public handleFocusLost(): void {
    this.input.releaseAll();
    this.audio.stopAllActiveNodes();
    if (this.activeGame) {
      this.activeGame.pauseFromBlur();
      this.syncDomState();
      this.render();
    }
  }

  private onTick(): void {
    this.tick += 1;
    const snap = this.input.getSnapshot();
    if (this.activeGame) {
      this.activeGame.updateTick(snap);
      this.storage.recordScore(this.activeGame.id, this.activeGame.getScore());
    }
    this.input.consumeTick();
    if (this.dom) {
      this.syncCursorStyle();
      this.syncStorageNotice();
    }
  }

  public render(): void {
    if (!this.ctx) return;
    if (this.pantalla === 'menu' || !this.activeGame) {
      renderMenu(
        this.ctx,
        this.seleccion,
        this.storage.getRecords(),
        this.tick,
        this.reducirMovimiento
      );
    } else {
      this.activeGame.render(this.ctx, {
        reducirDestellos: this.reducirDestellos,
        reducirMovimiento: this.reducirMovimiento,
        record: this.storage.getRecord(this.activeGame.id),
        tick: this.tick
      });
    }
  }

  public getPublicAPI(): ArcadeAPI {
    return {
      estado: (): EstadoArcade => ({
        pantalla: this.pantalla,
        seleccion: this.seleccion,
        records: this.storage.getRecords(),
        almacenamiento: this.storage.getMode(),
        mute: this.audio.isMuted(),
        reducirDestellos: this.reducirDestellos,
        reducirMovimiento: this.reducirMovimiento,
        simulaciones: this.mountedCount,
        tick: this.tick
      }),
      paso: (ms: number) => {
        this.scheduler.paso(ms);
        this.render();
      },
      abrir: (j: JuegoId) => this.abrir(j),
      menu: () => this.menu(),
      menuItems: (): MenuItemRect[] => MENU_ITEMS.map((m) => ({ ...m })),
      juego: (): JuegoAPI | null => (this.activeGame ? this.activeGame.getPublicAPI() : null)
    };
  }

  private isTouchEnvironment(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(any-pointer: coarse)').matches);
    const maxTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    return coarse || maxTouch || window.innerWidth <= 640;
  }

  private syncCursorStyle(): void {
    if (!this.dom) return;
    if (this.activeGame && this.activeGame.isPointerHidden()) {
      this.dom.canvas.style.cursor = 'none';
    } else if (this.pantalla === 'menu' || this.pantalla === 'tiro' || this.pantalla === 'circo') {
      this.dom.canvas.style.cursor = 'pointer';
    } else {
      this.dom.canvas.style.cursor = 'default';
    }
  }

  private syncStorageNotice(): void {
    if (!this.dom) return;
    this.dom.avisoAlmacenamiento.hidden = this.storage.getMode() !== 'memoria';
  }

  private syncDomState(): void {
    if (!this.dom) return;
    const d = this.dom;
    d.btnMute.textContent = this.audio.isMuted() ? 'Audio: OFF' : 'Audio: ON';
    d.btnMute.setAttribute('aria-pressed', String(this.audio.isMuted()));
    d.btnAyuda.setAttribute('aria-expanded', String(this.ayudaAbierta));
    d.optDestellos.checked = this.reducirDestellos;
    d.optMovimiento.checked = this.reducirMovimiento;

    this.syncStorageNotice();
    this.syncCursorStyle();

    // Panel de ayuda contextual + ubicacion unica de opt-destellos / opt-movimiento
    d.ayudaPanel.hidden = !this.ayudaAbierta;
    d.ayudaContenido.innerHTML = getHelpHtml(this.pantalla);

    if (this.ayudaAbierta) {
      if (d.panelOpciones.parentElement !== d.ayudaPanel) {
        d.ayudaPanel.appendChild(d.panelOpciones);
      }
      d.panelOpciones.hidden = false;
    } else {
      if (d.panelOpciones.parentElement !== d.bottomBar) {
        d.bottomBar.appendChild(d.panelOpciones);
      }
      d.panelOpciones.hidden = this.pantalla !== 'menu';
    }

    // Panel tactil contextual
    const showTouch = this.isTouchEnvironment();
    d.tactilCirco.hidden = !(showTouch && this.pantalla === 'circo');
    d.tactilPinball.hidden = !(showTouch && this.pantalla === 'pinball');

    const anyBottomVisible =
      !d.panelOpciones.hidden || !d.tactilCirco.hidden || !d.tactilPinball.hidden;
    d.bottomBar.hidden = !anyBottomVisible;
  }

  private updateCanvasSize(): void {
    if (!this.dom || typeof window === 'undefined') return;
    const headerH = this.dom.header.getBoundingClientRect().height || 40;
    const bottomH = this.dom.bottomBar.hidden
      ? 0
      : this.dom.bottomBar.getBoundingClientRect().height || 58;
    const availW = Math.max(160, window.innerWidth - 8);
    const availH = Math.max(120, window.innerHeight - headerH - bottomH - 10);
    const k = Math.max(1, Math.floor(Math.min(availW / 4, availH / 3)));
    this.dom.canvas.style.width = `${4 * k}px`;
    this.dom.canvas.style.height = `${3 * k}px`;
  }

  private bindDomEvents(d: ArcadeDomRefs): void {
    const on = <K extends keyof WindowEventMap>(
      target: EventTarget,
      event: K | string,
      listener: EventListenerOrEventListenerObject,
      options?: AddEventListenerOptions
    ) => {
      target.addEventListener(event, listener, options);
      this.cleanupListeners.push(() => target.removeEventListener(event, listener, options));
    };

    // Botones globales
    on(d.btnMenu, 'click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.menu();
    });
    on(d.btnMute, 'click', () => {
      this.audio.unlock();
      this.toggleMute();
    });
    on(d.btnPausa, 'click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.togglePause();
    });
    on(d.btnReiniciar, 'click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.restartGame();
    });
    on(d.btnAyuda, 'click', () => {
      this.audio.unlock();
      this.audio.playUiClick();
      this.toggleHelp();
    });
    on(d.optDestellos, 'change', () => {
      this.audio.unlock();
      this.setReducirDestellos(d.optDestellos.checked);
    });
    on(d.optMovimiento, 'change', () => {
      this.audio.unlock();
      this.setReducirMovimiento(d.optMovimiento.checked);
    });

    // Teclado global
    on(window, 'keydown', (ev: Event) => {
      const ke = ev as KeyboardEvent;
      this.input.handleKeyDown(ke.code, () => ke.preventDefault(), {
        onEscape: () => this.menu(),
        onToggleMute: () => this.toggleMute(),
        onMenuMove: (delta) => {
          this.seleccion = (((this.seleccion + delta) % 3 + 3) % 3) as 0 | 1 | 2;
          this.audio.playUiClick();
          this.render();
        },
        onMenuSelect: () => {
          const target = MENU_ORDER[this.seleccion];
          if (target) {
            this.audio.playUiClick();
            this.abrir(target);
          }
        },
        onUserGesture: () => this.audio.unlock()
      });
    });

    on(window, 'keyup', (ev: Event) => {
      const ke = ev as KeyboardEvent;
      this.input.handleKeyUp(ke.code);
    });

    // Puntero / touch sobre el canvas
    on(d.canvas, 'pointerdown', (ev: Event) => {
      const pe = ev as PointerEvent;
      this.audio.unlock();
      const pt = mapClientToLogical(pe.clientX, pe.clientY, d.canvas.getBoundingClientRect());
      this.input.setPointer(pt.x, pt.y, true);
      if (this.pantalla === 'menu') {
        const chosen = hitTestMenu(pt.x, pt.y);
        if (chosen) {
          this.audio.playUiClick();
          this.abrir(chosen);
        }
        return;
      }
      this.activeGame?.onCanvasPointerDown(pt.x, pt.y, pe.pointerType === 'touch');
    });

    on(d.canvas, 'pointermove', (ev: Event) => {
      const pe = ev as PointerEvent;
      const pt = mapClientToLogical(pe.clientX, pe.clientY, d.canvas.getBoundingClientRect());
      this.input.setPointer(pt.x, pt.y, true);
      if (this.pantalla !== 'menu') {
        this.activeGame?.onCanvasPointerMove(pt.x, pt.y);
      }
    });

    // Botones tactiles multitouch independientes por pointerId
    for (const tb of d.tactilButtons) {
      on(tb.element, 'pointerdown', (ev: Event) => {
        const pe = ev as PointerEvent;
        pe.preventDefault();
        this.audio.unlock();
        try {
          tb.element.setPointerCapture(pe.pointerId);
        } catch {
          // Ignorar si no soportado
        }
        this.input.pressPointerAction(pe.pointerId, tb.action);
      });
      const release = (ev: Event) => {
        const pe = ev as PointerEvent;
        this.input.releasePointerAction(pe.pointerId);
      };
      on(tb.element, 'pointerup', release);
      on(tb.element, 'pointercancel', release);
      on(tb.element, 'lostpointercapture', release);
    }

    // Foco y redimensionado
    on(window, 'blur', () => this.handleFocusLost());
    on(document, 'visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.handleFocusLost();
      }
    });
    on(window, 'resize', () => {
      this.syncDomState();
      this.updateCanvasSize();
      this.render();
    });
  }
}
