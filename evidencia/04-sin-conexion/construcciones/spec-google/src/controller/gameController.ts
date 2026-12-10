import { GestorSonido } from '../audio/sound';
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

export class ControladorJuego {
  readonly esManual: boolean;
  readonly semilla: number;
  readonly sonido = new GestorSonido();

  private estado: Estado;
  private saltoPendiente = false;
  private teclasAgachar = new Set<string>();
  private agacharTactil = false;
  private instanteChoqueMs: number | null = null;
  private ultimoFrameMs: number | null = null;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private listeners = new Set<() => void>();
  private snapshotCache: SnapshotUI;

  private touchInicioY = 0;
  private touchMaxDesplazamiento = 0;
  private touchAgachando = false;
  private ultimoTouchMs = -1000;

  private readonly onKeyDownBound = (e: KeyboardEvent) => this.manejarKeyDown(e);
  private readonly onKeyUpBound = (e: KeyboardEvent) => this.manejarKeyUp(e);
  private readonly onBlurBound = () => this.manejarPerdidaFoco();
  private readonly onVisibilityBound = () => {
    if (document.visibilityState === 'hidden') {
      this.manejarPerdidaFoco();
    }
  };

  constructor() {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const params = new URLSearchParams(search);
    this.esManual = params.get('manual') === '1';
    this.semilla = resolverSemilla(search);
    this.estado = nuevo(this.semilla, leerRecord());
    this.snapshotCache = this.construirSnapshot();

    this.exponerGlobal();
  }

  private construirSnapshot(): SnapshotUI {
    return {
      fase: this.estado.fase,
      puntaje: this.estado.puntaje,
      record: this.estado.record,
      semilla: this.estado.semilla,
      silenciado: this.sonido.estaSilenciado(),
    };
  }

  private exponerGlobal(): void {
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

  suscribir = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  obtenerSnapshot = (): SnapshotUI => {
    return this.snapshotCache;
  };

  montarCanvas(canvas: HTMLCanvasElement | null): void {
    if (this.canvasEl === canvas) return;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.canvasEl = canvas;
    if (canvas) {
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          if (this.canvasEl) {
            dibujarEscena(this.canvasEl, this.estado);
          }
        });
        this.resizeObserver.observe(canvas);
      }
      this.sincronizarVista();
    }
  }

  iniciarEventos(): () => void {
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    if (!this.esManual) {
      const tick = (ahora: number) => {
        if (this.ultimoFrameMs === null) {
          this.ultimoFrameMs = ahora;
        }
        const delta = Math.max(0, ahora - this.ultimoFrameMs);
        this.ultimoFrameMs = ahora;

        if (this.estado.fase === 'jugando') {
          this.ejecutarPaso(delta);
        } else if (this.canvasEl) {
          this.canvasEl.dataset.fase = this.estado.fase;
          this.canvasEl.dataset.puntaje = String(this.estado.puntaje);
          dibujarEscena(this.canvasEl, this.estado);
        }
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener('keydown', this.onKeyDownBound);
      window.removeEventListener('keyup', this.onKeyUpBound);
      window.removeEventListener('blur', this.onBlurBound);
      document.removeEventListener('visibilitychange', this.onVisibilityBound);
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.resizeObserver) {
        this.resizeObserver.disconnect();
        this.resizeObserver = null;
      }
    };
  }

  private sincronizarVista(): void {
    if (this.canvasEl) {
      this.canvasEl.dataset.fase = this.estado.fase;
      this.canvasEl.dataset.puntaje = String(this.estado.puntaje);
      dibujarEscena(this.canvasEl, this.estado);
    }

    const prev = this.snapshotCache;
    const silenciado = this.sonido.estaSilenciado();
    if (
      prev.fase !== this.estado.fase ||
      prev.puntaje !== this.estado.puntaje ||
      prev.record !== this.estado.record ||
      prev.silenciado !== silenciado
    ) {
      this.snapshotCache = {
        fase: this.estado.fase,
        puntaje: this.estado.puntaje,
        record: this.estado.record,
        semilla: this.estado.semilla,
        silenciado,
      };
      for (const listener of this.listeners) {
        listener();
      }
    }
  }

  private ejecutarPaso(ms: number, entradaExtra?: Entrada): void {
    const fasePrevia = this.estado.fase;
    const entradaEfectiva: Entrada = {
      saltar: Boolean(entradaExtra?.saltar || this.saltoPendiente),
      agachar: Boolean(
        entradaExtra?.agachar || this.teclasAgachar.size > 0 || this.agacharTactil
      ),
    };

    if (this.estado.fase === 'jugando' && ms > 0 && Number.isFinite(ms)) {
      this.saltoPendiente = false;
    }

    this.estado = paso(this.estado, ms, entradaEfectiva);

    if (fasePrevia !== 'fin' && this.estado.fase === 'fin') {
      this.instanteChoqueMs = performance.now();
      this.saltoPendiente = false;
      guardarRecord(this.estado.record);
      this.sonido.choque();
    }

    this.sincronizarVista();
  }

  accionSaltar(): void {
    const fase = this.estado.fase;
    if (fase === 'inicio' || fase === 'pausa') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.saltoPendiente = false;
      this.ultimoFrameMs = performance.now();
      this.sincronizarVista();
      return;
    }
    if (fase === 'fin') {
      if (
        this.instanteChoqueMs !== null &&
        performance.now() - this.instanteChoqueMs >= 400
      ) {
        this.nuevaPartidaInmediata();
      }
      return;
    }
    if (fase === 'jugando') {
      this.saltoPendiente = true;
      if (this.estado.y === 0 && !this.estado.agachado) {
        this.sonido.salto();
      }
    }
  }

  accionPausa(): void {
    if (this.estado.fase === 'jugando') {
      this.estado = { ...this.estado, fase: 'pausa' };
      this.saltoPendiente = false;
      this.teclasAgachar.clear();
      this.agacharTactil = false;
      this.sincronizarVista();
    } else if (this.estado.fase === 'pausa') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.saltoPendiente = false;
      this.ultimoFrameMs = performance.now();
      this.sincronizarVista();
    }
  }

  nuevaPartidaInmediata(): void {
    this.estado = reiniciar(this.semilla, this.estado.record);
    this.saltoPendiente = false;
    this.instanteChoqueMs = null;
    this.teclasAgachar.clear();
    this.agacharTactil = false;
    this.ultimoFrameMs = performance.now();
    this.sincronizarVista();
  }

  alternarSilencio(): void {
    this.sonido.alternarSilencio();
    this.sincronizarVista();
  }

  private manejarPerdidaFoco(): void {
    this.teclasAgachar.clear();
    this.agacharTactil = false;
    if (!this.esManual && this.estado.fase === 'jugando') {
      this.estado = { ...this.estado, fase: 'pausa' };
      this.saltoPendiente = false;
      this.sincronizarVista();
    }
  }

  private esTeclaSalto(e: KeyboardEvent): boolean {
    return e.code === 'Space' || e.key === ' ' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W';
  }

  private esTeclaAgachar(e: KeyboardEvent): boolean {
    return e.code === 'ArrowDown' || e.key === 's' || e.key === 'S';
  }

  private esTeclaPausa(e: KeyboardEvent): boolean {
    return e.key === 'p' || e.key === 'P' || e.code === 'Escape';
  }

  private manejarKeyDown(e: KeyboardEvent): void {
    if (this.esTeclaSalto(e)) {
      e.preventDefault();
      if (e.repeat) return;
      this.accionSaltar();
      return;
    }
    if (this.esTeclaAgachar(e)) {
      e.preventDefault();
      if (e.repeat) return;
      const estabaAgachado = this.teclasAgachar.size > 0;
      this.teclasAgachar.add(e.code || e.key);
      if (!estabaAgachado && this.estado.fase === 'jugando' && this.estado.y === 0) {
        this.sonido.agache();
      }
      return;
    }
    if (this.esTeclaPausa(e)) {
      e.preventDefault();
      if (e.repeat) return;
      this.accionPausa();
    }
  }

  private manejarKeyUp(e: KeyboardEvent): void {
    if (this.esTeclaAgachar(e)) {
      this.teclasAgachar.delete(e.code || e.key);
      this.teclasAgachar.delete('ArrowDown');
      this.teclasAgachar.delete('KeyS');
      this.teclasAgachar.delete('s');
      this.teclasAgachar.delete('S');
    }
  }

  manejarClickCanvas = (): void => {
    if (performance.now() - this.ultimoTouchMs < 600) {
      return;
    }
    this.accionSaltar();
  };

  manejarTouchStart = (e: React.TouchEvent<HTMLCanvasElement>): void => {
    const toque = e.touches[0];
    if (!toque) return;
    this.ultimoTouchMs = performance.now();
    this.touchInicioY = toque.clientY;
    this.touchMaxDesplazamiento = 0;
    this.touchAgachando = false;
  };

  manejarTouchMove = (e: React.TouchEvent<HTMLCanvasElement>): void => {
    const toque = e.touches[0];
    if (!toque) return;
    const dy = toque.clientY - this.touchInicioY;
    this.touchMaxDesplazamiento = Math.max(this.touchMaxDesplazamiento, Math.abs(dy));
    if (dy > 20) {
      if (!this.agacharTactil && this.estado.fase === 'jugando' && this.estado.y === 0) {
        this.sonido.agache();
      }
      this.agacharTactil = true;
      this.touchAgachando = true;
    }
  };

  manejarTouchEnd = (): void => {
    this.ultimoTouchMs = performance.now();
    this.agacharTactil = false;
    if (!this.touchAgachando && this.touchMaxDesplazamiento <= 20) {
      this.accionSaltar();
    }
    this.touchAgachando = false;
  };

  manejarTouchCancel = (): void => {
    this.ultimoTouchMs = performance.now();
    this.agacharTactil = false;
    this.touchAgachando = false;
  };
}
