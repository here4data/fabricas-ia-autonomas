import type { Consola } from './consola';
import type { Boton, Jugador } from './core';
import { elemento } from './interfaz';

const j1: Record<string, Boton> = { w: 'arriba', s: 'abajo', a: 'izquierda', d: 'derecha', f: 'A', g: 'B' };
const flechas: Record<string, Boton> = { ArrowUp: 'arriba', ArrowDown: 'abajo', ArrowLeft: 'izquierda', ArrowRight: 'derecha' };
const botones: [string, Boton][] = [
  ['arriba', 'arriba'], ['abajo', 'abajo'], ['izquierda', 'izquierda'], ['derecha', 'derecha'],
  ['a', 'A'], ['b', 'B'], ['start', 'START'],
];
type Accion = { n: Jugador; b: Boton };

export function entrada(c: Consola, pintar: () => void, suspenderReloj: () => void) {
  const canvas = elemento<HTMLCanvasElement>('pantalla');
  const claves = new Map<string, Accion>();
  const dedos = new Map<number, Accion & { el: HTMLButtonElement }>();
  let arrastre: number | null = null;
  const coarse = matchMedia('(pointer: coarse)');
  const actual = () => {
    const j = c.juego;
    return c.pantalla === 'juego' && j && j.cartucho !== 'callebravo' ? j.turno : 1;
  };
  const teclado = (k: string): Accion | null => {
    if (k === 'Enter') return { n: 1, b: 'START' };
    if (Object.hasOwn(j1, k)) return { n: 1, b: j1[k] };
    if (Object.hasOwn(flechas, k)) return { n: c.modo === '2J' && c.pantalla === 'juego' ? 2 : 1, b: flechas[k] };
    if (c.modo === '2J' && c.pantalla === 'juego') return k === 'k' || k === 'l' ? { n: 2, b: k === 'k' ? 'A' : 'B' } : null;
    return k === 'z' || k === 'x' ? { n: 1, b: k === 'z' ? 'A' : 'B' } : null;
  };
  coarse.addEventListener('change', () => { c.grueso = coarse.matches; pintar(); });
  window.addEventListener('keydown', e => {
    if (!c.teclado) { c.teclado = true; pintar(); }
    if (e.key === 'Escape') { e.preventDefault(); c.menu(); pintar(); return; }
    const el = e.target;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
    if (el instanceof HTMLButtonElement && (e.key === ' ' || (e.key === 'Enter' && c.pantalla !== 'juego'))) return;
    if (e.repeat) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'm') { c.alternarSonido(); pintar(); return; }
    const a = teclado(k);
    if (!a) return;
    e.preventDefault();
    c.sonido.activar();
    const fuente = e.code || k;
    claves.set(fuente, a);
    c.mandos.entrada(a.n, a.b, true, fuente);
  });
  window.addEventListener('keyup', e => {
    const fuente = e.code || (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const a = claves.get(fuente);
    if (a) c.mandos.entrada(a.n, a.b, false, fuente);
    claves.delete(fuente);
  });
  for (const [id, b] of botones) {
    const el = elemento<HTMLButtonElement>(`btn-${id}`);
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      c.sonido.activar();
      const n = b === 'START' ? 1 : actual();
      dedos.set(e.pointerId, { n, b, el });
      el.setPointerCapture(e.pointerId);
      c.mandos.entrada(n, b, true, e.pointerId);
    });
    const soltar = (e: PointerEvent) => {
      const a = dedos.get(e.pointerId);
      if (!a) return;
      dedos.delete(e.pointerId);
      c.mandos.entrada(a.n, a.b, false, e.pointerId);
    };
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
    el.addEventListener('lostpointercapture', soltar);
    el.addEventListener('click', e => {
      if (e.detail !== 0) return;
      c.sonido.activar();
      const n = b === 'START' ? 1 : actual();
      c.mandos.entrada(n, b, true, 'click');
      c.mandos.entrada(n, b, false, 'click');
    });
  }
  const apuntar = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    c.mandos.apuntar((e.clientX - r.left) * 320 / r.width);
  };
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    c.sonido.activar();
    if (c.pantalla !== 'juego' || c.juego?.cartucho !== 'acropop' || arrastre !== null) return;
    arrastre = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    apuntar(e);
  });
  canvas.addEventListener('pointermove', e => { if (arrastre === e.pointerId) apuntar(e); });
  const soltarArrastre = (e: PointerEvent) => {
    if (arrastre !== e.pointerId) return;
    arrastre = c.mandos.puntero = null;
  };
  canvas.addEventListener('pointerup', soltarArrastre);
  canvas.addEventListener('pointercancel', soltarArrastre);
  canvas.addEventListener('lostpointercapture', soltarArrastre);
  const liberar = () => {
    for (const [id, a] of dedos) if (a.el.hasPointerCapture(id)) a.el.releasePointerCapture(id);
    dedos.clear();
    if (arrastre !== null && canvas.hasPointerCapture(arrastre)) canvas.releasePointerCapture(arrastre);
    arrastre = null;
    claves.clear();
  };
  window.addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse' && e.isTrusted) c.sonido.activar();
  });
  c.liberarCapturas = liberar;
  elemento('btn-menu').addEventListener('click', () => { c.sonido.activar(); c.menu(); pintar(); });
  elemento('btn-sonido').addEventListener('click', () => { c.alternarSonido(); pintar(); });
  const pausa = () => { suspenderReloj(); c.sinFoco(); pintar(); };
  window.addEventListener('blur', pausa);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pausa();
    else suspenderReloj();
  });
}
