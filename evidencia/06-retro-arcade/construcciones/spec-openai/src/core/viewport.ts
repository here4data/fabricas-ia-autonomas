import type { Punto } from './types.ts';

export function ajustar(canvas: HTMLCanvasElement, marco: HTMLElement) {
  const observer = new ResizeObserver(() => {
    const escala = Math.min(marco.clientWidth / 800, marco.clientHeight / 600);
    canvas.style.width = `${800 * escala}px`;
    canvas.style.height = `${600 * escala}px`;
  });
  observer.observe(marco);
}

export function puntoLogico(canvas: HTMLCanvasElement, clientX: number, clientY: number): Punto | null {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const x = (clientX - rect.left) * 800 / rect.width;
  const y = (clientY - rect.top) * 600 / rect.height;
  return x >= 0 && x < 800 && y >= 0 && y < 600 ? { x, y } : null;
}
