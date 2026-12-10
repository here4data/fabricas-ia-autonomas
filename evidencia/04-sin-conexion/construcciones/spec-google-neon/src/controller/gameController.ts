import { MotorSonido } from '../audio/sound';
import { resolverSemilla } from '../engine/random';
import {
  clonarEstadoPublico,
  nuevo,
  paso,
  reiniciar,
  type Entrada,
  type Estado,
  type Fase,
} from '../engine/runner';
import { dibujarEscena } from '../render/scene';
import { guardarRecord, leerRecord } from '../storage/record';

export interface SnapshotUI {
  fase: Fase;
  puntaje: number;
  record: number;
  semilla: number;
  silenciado: boolean;
}

interface ToqueActivo {
  id: number;
  startX: number;
  startY: number;
  maxDist: number;
  deslizoAbajo: boolean;
}

type EscuchaUI = () => void;

const UMBRAL_DESLIZAR_PX = 20;
const ESPERA_FIN_MS = 400;
const VENTANA_DEDUP_CLIC_MS = 500;

export class ControladorJuego {
  readonly esManual: boolean;
  private estado: Estado;
  private readonly sonido = new MotorSonido();
  private saltoPendiente = false;
  private readonly teclasAgachar = new Set<string>();
  private agacharTactil = false;
  private toqueActivo: ToqueActivo | null = null;
  private ultimoToqueMs = -Infinity;
  private instanteChoqueMs: number | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private rafId: number | null = null;
  private ultimoFrameMs: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly escuchas = new Set<EscuchaUI>();
  private snapshot: SnapshotUI;
  private listenersGlobalesActivos = false;

  constructor() {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const params = new URLSearchParams(search);
    this.esManual = params.get('manual') === '1';
    const semilla = resolverSemilla(search);
    const recordInicial = leerRecord();
    this.estado = nuevo(semilla, recordInicial);
    this.snapshot = this.crearSnapshot();
    this.registrarInterfazGlobal();
  }

  private crearSnapshot(): SnapshotUI {
    return {
      fase: this.estado.fase,
      puntaje: this.estado.puntaje,
      record: this.estado.record,
      semilla: this.estado.semilla,
      silenciado: this.sonido.estaSilenciado(),
    };
  }

  private registrarInterfazGlobal(): void {
    if (typeof window === 'undefined') return;
    if (this.esManual) {
      window.__juego = {
        estado: () => clonarEstadoPublico(this.estado),
        paso: (ms: number, entrada?: Entrada) => {
          this.ejecutarPaso(ms, entrada);
        },
        tecla: (nombre: string) => {
          if (nombre === 'saltar') {
            this.accionSaltar();
          } else if (nombre === 'pausa') {
            this.accionPausa();
          }
        },
      };
    } else {
      window.__juego = {
        estado: () => clonarEstadoPublico(this.estado),
        paso: () => {},
        tecla: () => {},
      };
    }
  }

  suscribir = (escucha: EscuchaUI): (() => void) => {
    this.escuchas.add(escucha);
    return () => {
      this.escuchas.delete(escucha);
    };
  };

  obtenerSnapshot = (): SnapshotUI => this.snapshot;

  private notificarSiCambio(): void {
    const s = this.snapshot;
    const silenciado = this.sonido.estaSilenciado();
    if (
      s.fase !== this.estado.fase ||
      s.puntaje !== this.estado.puntaje ||
      s.record !== this.estado.record ||
      s.semilla !== this.estado.semilla ||
      s.silenciado !== silenciado
    ) {
      this.snapshot = this.crearSnapshot();
      for (const fn of this.escuchas) {
        fn();
      }
    }
  }

  private sincronizarCanvas(): void {
    const canvas = this.canvasEl;
    if (!canvas) return;
    canvas.dataset.fase = this.estado.fase;
    canvas.dataset.puntaje = String(this.estado.puntaje);
    dibujarEscena(canvas, this.estado);
  }

  private sincronizarVista(): void {
    this.sincronizarCanvas();
    this.notificarSiCambio();
  }

  vincularCanvas(canvas: HTMLCanvasElement | null): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.canvasEl = canvas;

    if (canvas) {
      this.sincronizarCanvas();
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.sincronizarCanvas();
        });
        this.resizeObserver.observe(canvas);
      }
      this.activarListenersGlobales();
      if (!this.esManual && this.rafId === null) {
        this.iniciarBucle();
      }
    } else {
      this.desactivarListenersGlobales();
      this.detenerBucle();
    }
  }

  private iniciarBucle(): void {
    this.ultimoFrameMs = null;
    const tick = (ahora: number) => {
      this.rafId = window.requestAnimationFrame(tick);
      if (this.estado.fase === 'jugando') {
        if (this.ultimoFrameMs === null) {
          this.ultimoFrameMs = ahora;
          this.sincronizarCanvas();
          return;
        }
        const deltaMs = Math.max(0, ahora - this.ultimoFrameMs);
        this.ultimoFrameMs = ahora;
        if (deltaMs > 0) {
          this.ejecutarPaso(deltaMs);
        } else {
          this.sincronizarCanvas();
        }
      } else {
        this.ultimoFrameMs = null;
        this.sincronizarCanvas();
      }
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private detenerBucle(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.ultimoFrameMs = null;
  }

  private ejecutarPaso(ms: number, entradaExtra?: Entrada): void {
    const fasePrevia = this.estado.fase;
    const entradaEfectiva: Entrada = {
      saltar: Boolean(entradaExtra?.saltar || this.saltoPendiente),
      agachar: Boolean(
        entradaExtra?.agachar || this.teclasAgachar.size > 0 || this.agacharTactil,
      ),
    };

    if (this.estado.fase === 'jugando' && Number.isFinite(ms) && ms > 0) {
      this.saltoPendiente = false;
    }

    this.estado = paso(this.estado, ms, entradaEfectiva);

    if (fasePrevia !== 'fin' && this.estado.fase === 'fin') {
      this.instanteChoqueMs = performance.now();
      this.saltoPendiente = false;
      this.ultimoFrameMs = null;
      guardarRecord(this.estado.record);
      this.sonido.choque();
    }

    this.sincronizarVista();
  }

  accionSaltar(): void {
    if (this.estado.fase === 'inicio') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.saltoPendiente = false;
      this.ultimoFrameMs = null;
      this.sincronizarVista();
      return;
    }

    if (this.estado.fase === 'pausa') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.saltoPendiente = false;
      this.ultimoFrameMs = null;
      this.sincronizarVista();
      return;
    }

    if (this.estado.fase === 'fin') {
      if (
        this.instanteChoqueMs !== null &&
        performance.now() - this.instanteChoqueMs >= ESPERA_FIN_MS
      ) {
        this.nuevaPartidaInmediata();
      }
      return;
    }

    // En 'jugando': guardar salto para el siguiente paso
    if (!this.saltoPendiente && this.estado.y === 0 && !this.estado.agachado) {
      this.sonido.salto();
    }
    this.saltoPendiente = true;
  }

  accionPausa(): void {
    if (this.estado.fase === 'jugando') {
      this.estado = { ...this.estado, fase: 'pausa' };
      this.saltoPendiente = false;
      this.ultimoFrameMs = null;
      this.teclasAgachar.clear();
      this.agacharTactil = false;
      this.toqueActivo = null;
      this.sincronizarVista();
      return;
    }

    if (this.estado.fase === 'pausa') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.saltoPendiente = false;
      this.ultimoFrameMs = null;
      this.sincronizarVista();
    }
  }

  nuevaPartidaInmediata(): void {
    this.estado = reiniciar(this.estado.semilla, this.estado.record);
    this.saltoPendiente = false;
    this.instanteChoqueMs = null;
    this.ultimoFrameMs = null;
    this.teclasAgachar.clear();
    this.agacharTactil = false;
    this.toqueActivo = null;
    this.sincronizarVista();
  }

  alternarSilencio(): void {
    this.sonido.alternarSilencio();
    this.notificarSiCambio();
  }

  manejarClickCanvas = (): void => {
    if (this.esManual) return;
    if (performance.now() - this.ultimoToqueMs < VENTANA_DEDUP_CLIC_MS) {
      return;
    }
    this.accionSaltar();
  };

  manejarTouchStart = (e: TouchEvent): void => {
    if (this.esManual) return;
    const t = e.changedTouches[0];
    if (!t) return;
    this.ultimoToqueMs = performance.now();
    this.toqueActivo = {
      id: t.identifier,
      startX: t.clientX,
      startY: t.clientY,
      maxDist: 0,
      deslizoAbajo: false,
    };
  };

  manejarTouchMove = (e: TouchEvent): void => {
    if (this.esManual || !this.toqueActivo) return;
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (t.identifier === this.toqueActivo.id) {
        const dx = t.clientX - this.toqueActivo.startX;
        const dy = t.clientY - this.toqueActivo.startY;
        const dist = Math.hypot(dx, dy);
        if (dist > this.toqueActivo.maxDist) {
          this.toqueActivo.maxDist = dist;
        }
        if (dy > UMBRAL_DESLIZAR_PX) {
          if (!this.agacharTactil && this.estado.fase === 'jugando' && this.estado.y === 0) {
            this.sonido.agache();
          }
          this.toqueActivo.deslizoAbajo = true;
          this.agacharTactil = true;
        }
        if (e.cancelable) {
          e.preventDefault();
        }
        break;
      }
    }
  };

  manejarTouchEnd = (e: TouchEvent): void => {
    if (this.esManual || !this.toqueActivo) return;
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (t.identifier === this.toqueActivo.id) {
        const dx = t.clientX - this.toqueActivo.startX;
        const dy = t.clientY - this.toqueActivo.startY;
        const distFinal = Math.max(this.toqueActivo.maxDist, Math.hypot(dx, dy));
        const fueToqueCorto = !this.toqueActivo.deslizoAbajo && distFinal <= UMBRAL_DESLIZAR_PX;
        this.toqueActivo = null;
        this.agacharTactil = false;
        this.ultimoToqueMs = performance.now();
        if (fueToqueCorto) {
          this.accionSaltar();
        }
        if (e.cancelable) {
          e.preventDefault();
        }
        break;
      }
    }
  };

  manejarTouchCancel = (): void => {
    this.toqueActivo = null;
    this.agacharTactil = false;
  };

  private esTeclaSaltar(e: KeyboardEvent): boolean {
    return (
      e.code === 'Space' ||
      e.key === ' ' ||
      e.code === 'ArrowUp' ||
      e.key === 'ArrowUp' ||
      e.code === 'KeyW' ||
      e.key === 'w' ||
      e.key === 'W'
    );
  }

  private claveAgachar(e: KeyboardEvent): string | null {
    if (e.code === 'ArrowDown' || e.key === 'ArrowDown') return 'ArrowDown';
    if (e.code === 'KeyS' || e.key === 's' || e.key === 'S') return 'KeyS';
    return null;
  }

  private esTeclaPausa(e: KeyboardEvent): boolean {
    return (
      e.code === 'KeyP' ||
      e.key === 'p' ||
      e.key === 'P' ||
      e.code === 'Escape' ||
      e.key === 'Escape'
    );
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (this.esManual) return;

    if (this.esTeclaSaltar(e)) {
      e.preventDefault();
      if (!e.repeat) {
        this.accionSaltar();
      }
      return;
    }

    const agachar = this.claveAgachar(e);
    if (agachar) {
      e.preventDefault();
      if (!this.teclasAgachar.has(agachar)) {
        this.teclasAgachar.add(agachar);
        if (this.estado.fase === 'jugando' && this.estado.y === 0) {
          this.sonido.agache();
        }
      }
      return;
    }

    if (this.esTeclaPausa(e)) {
      e.preventDefault();
      if (!e.repeat) {
        this.accionPausa();
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const agachar = this.claveAgachar(e);
    if (agachar) {
      this.teclasAgachar.delete(agachar);
    }
  };

  private readonly onBlur = (): void => {
    if (this.esManual) return;
    this.teclasAgachar.clear();
    this.agacharTactil = false;
    this.toqueActivo = null;
    if (this.estado.fase === 'jugando') {
      this.accionPausa();
    }
  };

  private readonly onVisibilityChange = (): void => {
    if (this.esManual) return;
    if (document.visibilityState === 'hidden') {
      this.teclasAgachar.clear();
      this.agacharTactil = false;
      this.toqueActivo = null;
      if (this.estado.fase === 'jugando') {
        this.accionPausa();
      }
    }
  };

  private activarListenersGlobales(): void {
    if (this.listenersGlobalesActivos || typeof window === 'undefined') return;
    this.listenersGlobalesActivos = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private desactivarListenersGlobales(): void {
    if (!this.listenersGlobalesActivos || typeof window === 'undefined') return;
    this.listenersGlobalesActivos = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }
}
