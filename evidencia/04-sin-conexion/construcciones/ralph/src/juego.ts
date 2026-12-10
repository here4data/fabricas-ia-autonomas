import { nuevo, paso, type Entrada, type Estado, type Interno } from './engine/runner';
import { dibujar } from './render/dibujo';

export const CLAVE_RECORD = 'sin-conexion:record';
const ESPERA_FIN_MS = 400;
const UMBRAL_DESLIZ = 20;

export interface Info { fase: Estado['fase']; puntaje: number; record: number }

export function leerRecord(): number {
  try {
    const v = localStorage.getItem(CLAVE_RECORD);
    if (v !== null && /^\d+$/.test(v)) return parseInt(v, 10);
  } catch { /* sin almacenamiento */ }
  return 0;
}

function guardarRecord(r: number): void {
  try { localStorage.setItem(CLAVE_RECORD, String(r)); } catch { /* ignorar */ }
}

export interface Juego {
  estado(): Estado;
  nuevaPartida(): void;
  destruir(): void;
}

export function crearJuego(
  canvas: HTMLCanvasElement,
  semilla: number,
  manual: boolean,
  onCambio: (i: Info) => void,
): Juego {
  const ctx = canvas.getContext('2d')!;
  let e: Interno = nuevo(semilla, leerRecord());
  let saltoPendiente = false;
  let teclasAbajo = false;     // Flecha abajo / S
  let deslizAbajo = false;     // gesto táctil de agacharse
  let finEn = 0;               // performance.now() del choque
  let ultimo: Info | null = null;

  const publicar = (): void => {
    canvas.dataset.fase = e.fase;
    canvas.dataset.puntaje = String(e.puntaje);
    if (!ultimo || ultimo.fase !== e.fase || ultimo.puntaje !== e.puntaje || ultimo.record !== e.record) {
      ultimo = { fase: e.fase, puntaje: e.puntaje, record: e.record };
      onCambio(ultimo);
    }
  };

  const copia = (): Estado => ({
    fase: e.fase, semilla: e.semilla, t: e.t, distancia: e.distancia, puntaje: e.puntaje,
    record: e.record, velocidad: e.velocidad, y: e.y, vy: e.vy, agachado: e.agachado,
    obstaculos: e.obstaculos.map((o) => ({ ...o })),
  });

  // Toda transición de fase limpia las entradas guardadas (la pulsación se consume).
  const limpiarEntradas = (): void => { saltoPendiente = false; };

  const empezar = (): void => {
    e = { ...nuevo(e.semilla, e.record), fase: 'jugando' };
    limpiarEntradas();
    finEn = 0;
    publicar();
  };

  const avanzar = (ms: number, entrada: Entrada): void => {
    const antes = e.fase;
    e = paso(e, ms, entrada) as Interno;
    if (antes === 'jugando' && e.fase === 'fin') {
      finEn = performance.now();
      guardarRecord(e.record);
      limpiarEntradas();
    }
    publicar();
  };

  const saltar = (): void => {
    switch (e.fase) {
      case 'inicio':
        e = { ...e, fase: 'jugando' };
        limpiarEntradas();
        break;
      case 'pausa':
        e = { ...e, fase: 'jugando' };
        limpiarEntradas();
        break;
      case 'fin':
        if (performance.now() - finEn >= ESPERA_FIN_MS) empezar();
        return;
      case 'jugando':
        saltoPendiente = true;
        return;
    }
    publicar();
  };

  const pausa = (): void => {
    if (e.fase === 'jugando') {
      e = { ...e, fase: 'pausa', agachado: false };
      limpiarEntradas();
    } else if (e.fase === 'pausa') {
      e = { ...e, fase: 'jugando' };
      limpiarEntradas();
    } else return;
    publicar();
  };

  const pausarPorFoco = (): void => {
    teclasAbajo = false;
    deslizAbajo = false;
    if (e.fase === 'jugando') pausa();
  };

  // ---- Teclado ----
  const esSaltar = (k: string): boolean => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
  const alBajar = (ev: KeyboardEvent): void => {
    const k = ev.key;
    if (esSaltar(k)) {
      ev.preventDefault();
      if (!ev.repeat) saltar();
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      ev.preventDefault();
      teclasAbajo = true;
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (!ev.repeat) pausa();
    }
  };
  const alSubir = (ev: KeyboardEvent): void => {
    const k = ev.key;
    if (k === 'ArrowDown' || k === 's' || k === 'S') teclasAbajo = false;
    if (k === ' ') ev.preventDefault();
  };

  // ---- Puntero (ratón y táctil; sin eventos click/touch duplicados) ----
  let ptrId: number | null = null;
  let ptrY = 0;
  let ptrMovido = false;
  let ultimoPuntero = -Infinity;

  const alPresionar = (ev: PointerEvent): void => {
    ultimoPuntero = performance.now();
    if (ptrId !== null) return;
    ptrId = ev.pointerId;
    ptrY = ev.clientY;
    ptrMovido = false;
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* sin captura */ }
    if (ev.pointerType === 'mouse') saltar();
  };
  const alMover = (ev: PointerEvent): void => {
    if (ev.pointerId !== ptrId || ev.pointerType === 'mouse') return;
    if (ev.clientY - ptrY > UMBRAL_DESLIZ) { ptrMovido = true; deslizAbajo = true; }
    else if (Math.abs(ev.clientY - ptrY) > UMBRAL_DESLIZ) ptrMovido = true;
  };
  const alSoltar = (ev: PointerEvent): void => {
    if (ev.pointerId !== ptrId) return;
    ultimoPuntero = performance.now();
    ptrId = null;
    deslizAbajo = false;
    if (ev.pointerType !== 'mouse' && ev.type === 'pointerup' && !ptrMovido) saltar();
  };
  const alClic = (): void => {
    // Un clic sintético sin puntero previo; si viene de un puntero ya tratado, se ignora.
    if (performance.now() - ultimoPuntero < 800) return;
    saltar();
  };
  const alMenu = (ev: Event): void => ev.preventDefault();

  window.addEventListener('keydown', alBajar);
  window.addEventListener('keyup', alSubir);
  canvas.addEventListener('pointerdown', alPresionar);
  canvas.addEventListener('pointermove', alMover);
  canvas.addEventListener('pointerup', alSoltar);
  canvas.addEventListener('pointercancel', alSoltar);
  canvas.addEventListener('click', alClic);
  canvas.addEventListener('contextmenu', alMenu);
  const alOcultar = (): void => { if (document.hidden && !manual) pausarPorFoco(); };
  const alPerderFoco = (): void => { teclasAbajo = false; deslizAbajo = false; if (!manual) pausarPorFoco(); };
  window.addEventListener('blur', alPerderFoco);
  document.addEventListener('visibilitychange', alOcultar);

  // ---- Bucle ----
  let raf = 0;
  let previo: number | null = null;
  const cuadro = (ahora: number): void => {
    if (!manual) {
      if (e.fase === 'jugando' && previo !== null) {
        const ms = ahora - previo;
        const entrada: Entrada = { saltar: saltoPendiente, agachar: teclasAbajo || deslizAbajo };
        saltoPendiente = false;
        if (ms > 0) avanzar(ms, entrada);
      }
      previo = e.fase === 'jugando' ? ahora : null;
    }
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.width / 3 * dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    dibujar(ctx, e, w, h, ahora);
    publicar();
    raf = requestAnimationFrame(cuadro);
  };
  raf = requestAnimationFrame(cuadro);

  const w = window as unknown as { __juego: unknown };
  if (manual) {
    w.__juego = {
      estado: copia,
      paso: (ms: number, entrada?: Entrada) => {
        const en: Entrada = {
          saltar: !!entrada?.saltar || saltoPendiente,
          agachar: !!entrada?.agachar || teclasAbajo || deslizAbajo,
        };
        saltoPendiente = false;
        avanzar(ms, en);
      },
      tecla: (nombre: string) => {
        if (nombre === 'saltar') saltar();
        else if (nombre === 'pausa') pausa();
      },
    };
  } else {
    w.__juego = { estado: copia, paso: () => {}, tecla: () => {} };
  }
  publicar();

  return {
    estado: copia,
    nuevaPartida: empezar,
    destruir: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', alBajar);
      window.removeEventListener('keyup', alSubir);
      window.removeEventListener('blur', alPerderFoco);
      document.removeEventListener('visibilitychange', alOcultar);
      canvas.removeEventListener('pointerdown', alPresionar);
      canvas.removeEventListener('pointermove', alMover);
      canvas.removeEventListener('pointerup', alSoltar);
      canvas.removeEventListener('pointercancel', alSoltar);
      canvas.removeEventListener('click', alClic);
      canvas.removeEventListener('contextmenu', alMenu);
    },
  };
}
