import { copiaPublica, nuevo, paso, semillaDesdeQuery } from '../engine/runner.ts';
import type { Entrada, Estado } from '../engine/runner.ts';
import { dibujar } from '../render/dibujo.ts';

const CLAVE_RECORD = 'sin-conexion:record';
const ESPERA_FIN_MS = 400;

export function leerRecord(): number {
  try {
    const v = window.localStorage.getItem(CLAVE_RECORD);
    return v !== null && /^\d+$/.test(v) ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

function guardarRecord(r: number): void {
  try {
    window.localStorage.setItem(CLAVE_RECORD, String(r));
  } catch {
    /* sin almacenamiento: se ignora */
  }
}

export interface Vista { fase: Estado['fase']; puntaje: number; record: number; semilla: number }

export class Controlador {
  estado: Estado;
  readonly semilla: number;
  readonly manual: boolean;
  /** Salto guardado para el siguiente `paso` (solo en `jugando`). */
  private pendiente = false;
  /** Agacharse mantenido por teclado y por toque. */
  agacharTeclado = false;
  agacharToque = false;
  /** Reloj real (performance.now) del choque; 0 si no estamos en `fin`. */
  private tFin = 0;
  private vista: Vista;
  private oyentes = new Set<() => void>();
  private canvas: HTMLCanvasElement | null = null;
  private raf = 0;

  constructor(params: URLSearchParams) {
    this.manual = params.get('manual') === '1';
    this.semilla = semillaDesdeQuery(params.get('seed'));
    this.estado = nuevo(this.semilla, leerRecord());
    this.vista = this.calcularVista();
  }

  // ---- suscripción para React ----
  suscribir = (f: () => void): (() => void) => {
    this.oyentes.add(f);
    return () => { this.oyentes.delete(f); };
  };
  obtenerVista = (): Vista => this.vista;

  private calcularVista(): Vista {
    const e = this.estado;
    return { fase: e.fase, puntaje: e.puntaje, record: e.record, semilla: e.semilla };
  }

  private cambio(): void {
    const v = this.calcularVista();
    const p = this.vista;
    if (v.fase !== p.fase || v.puntaje !== p.puntaje || v.record !== p.record) {
      this.vista = v;
      this.oyentes.forEach((f) => f());
    }
    this.sincronizarAtributos();
  }

  private sincronizarAtributos(): void {
    if (!this.canvas) return;
    this.canvas.dataset.fase = this.estado.fase;
    this.canvas.dataset.puntaje = String(this.estado.puntaje);
  }

  // ---- transiciones (§4.2) ----
  /** Pulsación de saltar (tecla, clic, toque). Toda pulsación que transiciona se consume. */
  saltar(): void {
    const f = this.estado.fase;
    if (f === 'inicio') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.pendiente = false;
    } else if (f === 'jugando') {
      this.pendiente = true;
    } else if (f === 'pausa') {
      this.estado = { ...this.estado, fase: 'jugando' };
      this.pendiente = false;
    } else if (f === 'fin') {
      if (performance.now() - this.tFin >= ESPERA_FIN_MS) this.nuevaPartida();
      return;
    }
    this.cambio();
  }

  /** Tecla P / Escape. */
  alternarPausa(): void {
    const f = this.estado.fase;
    if (f === 'jugando') this.estado = { ...this.estado, fase: 'pausa' };
    else if (f === 'pausa') this.estado = { ...this.estado, fase: 'jugando' };
    else return;
    this.pendiente = false;
    this.cambio();
  }

  /** Pérdida de foco / pestaña oculta. */
  pausarPorFoco(): void {
    this.agacharTeclado = false;
    this.agacharToque = false;
    if (this.estado.fase === 'jugando') {
      this.estado = { ...this.estado, fase: 'pausa' };
      this.pendiente = false;
      this.cambio();
    }
  }

  /** Equivale a nuevo(semilla, record) con fase = 'jugando'; reinicia también todo lo auxiliar. */
  nuevaPartida(): void {
    this.estado = { ...nuevo(this.semilla, this.estado.record), fase: 'jugando' };
    this.pendiente = false;
    this.tFin = 0;
    this.cambio();
  }

  // ---- avance ----
  avanzar(ms: number, entrada: Entrada): void {
    if (this.estado.fase !== 'jugando') return;
    const saltar = !!entrada.saltar || this.pendiente;
    this.pendiente = false;
    this.estado = paso(this.estado, ms, { saltar, agachar: entrada.agachar });
    if (this.estado.fase === 'fin') {
      this.tFin = performance.now();
      this.pendiente = false;
      guardarRecord(this.estado.record);
    }
    this.cambio();
  }

  // ---- canvas y bucle ----
  adjuntar(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.sincronizarAtributos();
    let ultimo = performance.now();
    const tick = (ahora: number) => {
      const delta = ahora - ultimo;
      ultimo = ahora;
      if (!this.manual) {
        this.avanzar(delta, { agachar: this.agacharTeclado || this.agacharToque });
      }
      this.pintar(ahora);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  soltar(): void {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }

  private pintar(ahora: number): void {
    const c = this.canvas;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    if (w <= 0) return;
    const h = w / 3;
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (c.width !== pw || c.height !== ph) {
      c.width = pw;
      c.height = ph;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    dibujar(ctx, this.estado, pw, ph, w, ahora);
    this.sincronizarAtributos();
  }

  // ---- API del evaluador (§4.7) ----
  instalarApi(): void {
    const copia = () => copiaPublica(this.estado);
    const api = {
      estado: copia,
      paso: (ms: number, entrada?: Entrada) => {
        if (this.manual) this.avanzar(ms, entrada ?? {});
      },
      tecla: (nombre: string) => {
        if (!this.manual) return;
        if (nombre === 'saltar') this.saltar();
        else if (nombre === 'pausa') this.alternarPausa();
      },
    };
    (window as unknown as { __juego: typeof api }).__juego = api;
  }
}
