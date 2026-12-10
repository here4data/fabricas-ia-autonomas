export const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Dibuja texto con fillText reduciendo el cuerpo hasta que quepa en maxAncho. */
export function ajustarTexto(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  tam: number,
  maxAncho: number,
  peso = '700',
): void {
  ctx.font = `${peso} ${tam}px ${FUENTE}`;
  const w = ctx.measureText(s).width;
  if (w > maxAncho) {
    ctx.font = `${peso} ${Math.floor((tam * maxAncho) / w)}px ${FUENTE}`;
  }
  ctx.fillText(s, x, y);
}
