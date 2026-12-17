/** Dibuja una matriz de píxeles original; cada carácter es un color de la paleta ('.' = transparente). */
export function dibujarSprite(
  ctx: CanvasRenderingContext2D,
  filas: readonly string[],
  paleta: Record<string, string>,
  x: number,
  y: number,
  escala = 1,
  espejo = false,
): void {
  for (let r = 0; r < filas.length; r++) {
    const fila = filas[r];
    for (let c = 0; c < fila.length; c++) {
      const col = paleta[fila[c]];
      if (!col) continue;
      ctx.fillStyle = col;
      const cx = espejo ? fila.length - 1 - c : c;
      ctx.fillRect(x + cx * escala, y + r * escala, escala, escala);
    }
  }
}

export function texto(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  tam: number,
  color: string,
  alinear: CanvasTextAlign = "left",
): void {
  ctx.font = `bold ${tam}px ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace`;
  ctx.textAlign = alinear;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillText(s, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
