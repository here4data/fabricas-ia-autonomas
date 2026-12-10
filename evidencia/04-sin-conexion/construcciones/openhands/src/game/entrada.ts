import type { Controlador } from './controlador';

const SALTAR = new Set(['ArrowUp', 'w', 'W']);
const AGACHAR = new Set(['ArrowDown', 's', 'S']);
const PAUSA = new Set(['p', 'P', 'Escape']);
const UMBRAL_DESLIZ = 20;

/** Teclado, clic, toque, foco y visibilidad. En modo manual no se registra nada. */
export function registrarEntrada(c: Controlador, canvas: HTMLElement): () => void {
  if (c.manual) return () => {};

  const abajo = (ev: KeyboardEvent) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key;
    if (k === ' ' || SALTAR.has(k)) {
      ev.preventDefault();
      if (!ev.repeat) c.saltar();
    } else if (AGACHAR.has(k)) {
      ev.preventDefault();
      c.agachar(k.toLowerCase() === 's' ? 's' : 'abajo', true);
    } else if (PAUSA.has(k)) {
      ev.preventDefault();
      if (!ev.repeat) c.alternarPausa();
    }
  };
  const arriba = (ev: KeyboardEvent) => {
    if (AGACHAR.has(ev.key)) c.agachar(ev.key.toLowerCase() === 's' ? 's' : 'abajo', false);
  };

  // Toque: una pulsación cuenta una sola vez (se suprime el `click` sintetizado).
  let y0 = 0, deslizo = false, activo = false, ultimoToque = -Infinity;
  const tStart = (ev: TouchEvent) => {
    ev.preventDefault();
    if (activo) return;
    activo = true; deslizo = false; y0 = ev.touches[0].clientY;
  };
  const tMove = (ev: TouchEvent) => {
    ev.preventDefault();
    if (!activo || deslizo) return;
    if (ev.touches[0].clientY - y0 > UMBRAL_DESLIZ) { deslizo = true; c.agacharToque(true); }
  };
  const tEnd = (ev: TouchEvent) => {
    ev.preventDefault();
    if (!activo || ev.touches.length > 0) return;
    activo = false; ultimoToque = performance.now();
    c.agacharToque(false);
    if (!deslizo) c.saltar();
    deslizo = false;
  };
  const tCancel = () => { activo = false; deslizo = false; c.agacharToque(false); };
  const clic = () => {
    if (performance.now() - ultimoToque < 700) return;
    c.saltar();
  };

  const perder = () => { c.soltarTodo(); c.pausar(); };
  const visib = () => { if (document.visibilityState === 'hidden') perder(); };

  window.addEventListener('keydown', abajo);
  window.addEventListener('keyup', arriba);
  window.addEventListener('blur', perder);
  document.addEventListener('visibilitychange', visib);
  canvas.addEventListener('touchstart', tStart, { passive: false });
  canvas.addEventListener('touchmove', tMove, { passive: false });
  canvas.addEventListener('touchend', tEnd, { passive: false });
  canvas.addEventListener('touchcancel', tCancel);
  canvas.addEventListener('click', clic);
  return () => {
    window.removeEventListener('keydown', abajo);
    window.removeEventListener('keyup', arriba);
    window.removeEventListener('blur', perder);
    document.removeEventListener('visibilitychange', visib);
    canvas.removeEventListener('touchstart', tStart);
    canvas.removeEventListener('touchmove', tMove);
    canvas.removeEventListener('touchend', tEnd);
    canvas.removeEventListener('touchcancel', tCancel);
    canvas.removeEventListener('click', clic);
  };
}
