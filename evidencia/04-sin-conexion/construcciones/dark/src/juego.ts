import { iniciarPartida, nuevo, parsearSemilla, paso } from './engine/runner.ts';
import type { Entrada, Estado, EstadoMotor, Fase } from './engine/runner.ts';
import { dibujar } from './render/canvas.ts';
import { descargarTarjeta } from './share/card.ts';

const CLAVE_RECORD = 'sin-conexion:record';
const ESPERA_FIN_MS = 400;
const UMBRAL_TOQUE = 20;

export interface Vista {
  fase: Fase;
  puntaje: number;
  record: number;
}

export interface Juego {
  nuevaPartida(): void;
  compartir(): void;
  destruir(): void;
}

declare global {
  interface Window {
    __juego?: {
      estado(): Estado;
      paso(ms: number, entrada?: Entrada): void;
      tecla(nombre: string): void;
    };
  }
}

function leerRecord(): number {
  try {
    const v = localStorage.getItem(CLAVE_RECORD);
    return v !== null && /^\d+$/.test(v) ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

function copiar(e: EstadoMotor): Estado {
  return { ...e, obstaculos: e.obstaculos.map((o) => ({ ...o })) };
}

export function crearJuego(canvas: HTMLCanvasElement, alCambiar: (v: Vista) => void): Juego {
  const params = new URLSearchParams(window.location.search);
  const manual = params.get('manual') === '1';
  const semilla = parsearSemilla(params.get('seed'), Date.now());

  let e: EstadoMotor = nuevo(semilla, leerRecord());
  let saltoPendiente = false;
  let finMs = 0;
  let teclaAbajo = false;
  let toqueAbajo = false;
  let ultimaFase: Fase = e.fase;
  let ultimaVista = '';
  let ultimoToqueMs = -Infinity;

  function sincronizar(): void {
    if (e.fase === 'fin' && ultimaFase !== 'fin') {
      finMs = performance.now();
      try {
        localStorage.setItem(CLAVE_RECORD, String(e.record));
      } catch {
        /* almacenamiento no disponible */
      }
    }
    if (e.fase !== 'jugando') saltoPendiente = false;
    ultimaFase = e.fase;
    canvas.dataset.fase = e.fase;
    canvas.dataset.puntaje = String(e.puntaje);
    const v: Vista = { fase: e.fase, puntaje: e.puntaje, record: e.record };
    const clave = `${v.fase}|${v.puntaje}|${v.record}`;
    if (clave !== ultimaVista) {
      ultimaVista = clave;
      alCambiar(v);
    }
  }

  function empezar(): void {
    e = iniciarPartida(e);
    saltoPendiente = false;
    sincronizar();
  }

  function accionSaltar(): void {
    switch (e.fase) {
      case 'inicio':
      case 'pausa':
        e = { ...e, fase: 'jugando' };
        saltoPendiente = false;
        break;
      case 'fin':
        if (performance.now() - finMs >= ESPERA_FIN_MS) empezar();
        break;
      case 'jugando':
        saltoPendiente = true;
        break;
    }
    sincronizar();
  }

  function accionPausa(): void {
    if (e.fase === 'jugando') e = { ...e, fase: 'pausa' };
    else if (e.fase === 'pausa') e = { ...e, fase: 'jugando' };
    saltoPendiente = false;
    sincronizar();
  }

  function avanzar(ms: number, entrada: Entrada): void {
    const salto = !!entrada.saltar || saltoPendiente;
    if (ms > 0) saltoPendiente = false;
    e = paso(e, ms, { saltar: salto, agachar: !!entrada.agachar });
    sincronizar();
  }

  const limpiezas: Array<() => void> = [];
  const escuchar = <K extends keyof WindowEventMap>(t: Window, n: K, f: (ev: WindowEventMap[K]) => void) => {
    t.addEventListener(n, f);
    limpiezas.push(() => t.removeEventListener(n, f));
  };

  window.__juego = {
    estado: () => copiar(e),
    paso: (ms, entrada) => {
      if (manual) avanzar(ms, entrada ?? {});
    },
    tecla: (nombre) => {
      if (!manual) return;
      if (nombre === 'saltar') accionSaltar();
      else if (nombre === 'pausa') accionPausa();
    },
  };

  if (!manual) {
    const esSalto = (k: string) => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
    escuchar(window, 'keydown', (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key;
      if (esSalto(k)) {
        ev.preventDefault();
        if (!ev.repeat) accionSaltar();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        ev.preventDefault();
        teclaAbajo = true;
      } else if (k === 'p' || k === 'P' || k === 'Escape') {
        if (!ev.repeat) accionPausa();
      }
    });
    escuchar(window, 'keyup', (ev) => {
      const k = ev.key;
      if (k === 'ArrowDown' || k === 's' || k === 'S') teclaAbajo = false;
      if (k === ' ') ev.preventDefault();
    });
    const perderFoco = () => {
      teclaAbajo = false;
      toqueAbajo = false;
      if (e.fase === 'jugando') accionPausa();
    };
    escuchar(window, 'blur', perderFoco);
    const vis = () => {
      if (document.hidden) perderFoco();
    };
    document.addEventListener('visibilitychange', vis);
    limpiezas.push(() => document.removeEventListener('visibilitychange', vis));

    const onClick = () => {
      if (performance.now() - ultimoToqueMs < 700) return;
      accionSaltar();
    };
    canvas.addEventListener('click', onClick);
    limpiezas.push(() => canvas.removeEventListener('click', onClick));

    let ini: { x: number; y: number } | null = null;
    let desplazado = false;
    const onStart = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t || ini) return;
      ini = { x: t.clientX, y: t.clientY };
      desplazado = false;
      toqueAbajo = false;
    };
    const onMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t || !ini) return;
      const dx = t.clientX - ini.x;
      const dy = t.clientY - ini.y;
      if (Math.hypot(dx, dy) > UMBRAL_TOQUE) desplazado = true;
      if (dy > UMBRAL_TOQUE) toqueAbajo = true;
    };
    const onEnd = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
      if (ev.touches.length > 0) return;
      ultimoToqueMs = performance.now();
      toqueAbajo = false;
      const fueToque = ini !== null && !desplazado && ev.type === 'touchend';
      ini = null;
      if (fueToque) accionSaltar();
    };
    canvas.addEventListener('touchstart', onStart, { passive: true });
    canvas.addEventListener('touchmove', onMove, { passive: true });
    canvas.addEventListener('touchend', onEnd);
    canvas.addEventListener('touchcancel', onEnd);
    limpiezas.push(() => {
      canvas.removeEventListener('touchstart', onStart);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onEnd);
      canvas.removeEventListener('touchcancel', onEnd);
    });
  }

  // Dimensionado nítido: canvas.width = ancho CSS × devicePixelRatio, proporción 3:1.
  function ajustar(): void {
    const w = canvas.clientWidth;
    if (w <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    const ancho = Math.max(1, Math.round(w * dpr));
    const alto = Math.max(1, Math.round((w / 3) * dpr));
    if (canvas.width !== ancho) canvas.width = ancho;
    if (canvas.height !== alto) canvas.height = alto;
  }
  const ro = new ResizeObserver(ajustar);
  ro.observe(canvas);
  escuchar(window, 'resize', ajustar);
  ajustar();

  let raf = 0;
  let previo = performance.now();
  function frame(ahora: number): void {
    const delta = Math.min(Math.max(ahora - previo, 0), 100);
    previo = ahora;
    if (!manual && e.fase === 'jugando') {
      avanzar(delta, { agachar: teclaAbajo || toqueAbajo });
    }
    canvas.dataset.fase = e.fase;
    canvas.dataset.puntaje = String(e.puntaje);
    dibujar(canvas, e);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  sincronizar();

  return {
    nuevaPartida: () => {
      if (e.fase === 'fin') empezar();
    },
    compartir: () => {
      if (e.fase === 'fin') descargarTarjeta(copiar(e));
    },
    destruir: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      limpiezas.forEach((f) => f());
    },
  };
}
