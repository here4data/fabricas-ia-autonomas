// Teclado, ratón y táctil → intenciones del controlador (PRD §4.2).
import type { Controlador } from './controller.ts';

const UMBRAL_PX = 20;
const SUPRIME_CLICK_MS = 700;

export function conectarEntrada(c: Controlador, lienzo: HTMLElement): () => void {
  const abajo = { flecha: false, s: false };
  let ultimoToque = -Infinity;
  let x0 = 0;
  let y0 = 0;
  let deslizando = false;
  let tocando = false;

  const salta = (k: string) => k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W';

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (salta(k)) {
      if (k === ' ' || k === 'ArrowUp') e.preventDefault();
      if (!e.repeat && !c.manual) c.accionSaltar();
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      if (k === 'ArrowDown') { e.preventDefault(); abajo.flecha = true; } else abajo.s = true;
      c.agachar(true);
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (!e.repeat && !c.manual) c.alternarPausa();
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    const k = e.key;
    if (k === ' ') e.preventDefault();
    if (k === 'ArrowDown') abajo.flecha = false;
    else if (k === 's' || k === 'S') abajo.s = false;
    else return;
    c.agachar(abajo.flecha || abajo.s);
  };

  const onClick = (): void => {
    if (c.manual) return;
    if (performance.now() - ultimoToque < SUPRIME_CLICK_MS) return;
    c.accionSaltar();
  };
  const onTouchStart = (e: TouchEvent): void => {
    e.preventDefault();
    if (tocando) return;
    tocando = true;
    deslizando = false;
    x0 = e.touches[0]?.clientX ?? 0;
    y0 = e.touches[0]?.clientY ?? 0;
  };
  const onTouchMove = (e: TouchEvent): void => {
    e.preventDefault();
    if (!tocando) return;
    const dy = (e.touches[0]?.clientY ?? y0) - y0;
    const dx = (e.touches[0]?.clientX ?? x0) - x0;
    if (Math.abs(dy) > UMBRAL_PX || Math.abs(dx) > UMBRAL_PX) deslizando = true;
    c.agachar(dy > UMBRAL_PX);
  };
  const onTouchEnd = (e: TouchEvent): void => {
    e.preventDefault();
    if (!tocando) return;
    tocando = false;
    ultimoToque = performance.now();
    c.agachar(false);
    if (!deslizando) c.accionSaltar();
    deslizando = false;
  };
  const onTouchCancel = (): void => { tocando = false; deslizando = false; c.agachar(false); };

  const onBlur = (): void => {
    abajo.flecha = false;
    abajo.s = false;
    c.agachar(false);
    if (!c.manual) c.pausar();
  };
  const onVis = (): void => { if (document.hidden && !c.manual) c.pausar(); };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVis);
  lienzo.addEventListener('click', onClick);
  const opt = { passive: false } as const;
  lienzo.addEventListener('touchstart', onTouchStart, opt);
  lienzo.addEventListener('touchmove', onTouchMove, opt);
  lienzo.addEventListener('touchend', onTouchEnd, opt);
  lienzo.addEventListener('touchcancel', onTouchCancel);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('visibilitychange', onVis);
    lienzo.removeEventListener('click', onClick);
    lienzo.removeEventListener('touchstart', onTouchStart);
    lienzo.removeEventListener('touchmove', onTouchMove);
    lienzo.removeEventListener('touchend', onTouchEnd);
    lienzo.removeEventListener('touchcancel', onTouchCancel);
  };
}
