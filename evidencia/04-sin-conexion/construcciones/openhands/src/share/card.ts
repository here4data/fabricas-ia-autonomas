export const FRASE = 'La señal vuelve; tú sigues corriendo.';

function ajustar(ctx: CanvasRenderingContext2D, texto: string, maxPx: number, tam: number, peso: string): void {
  let t = tam;
  do {
    ctx.font = `${peso} ${t}px system-ui, "Segoe UI", Arial, sans-serif`;
    t -= 2;
  } while (ctx.measureText(texto).width > maxPx && t > 12);
}

export function dibujarTarjeta(ctx: CanvasRenderingContext2D, puntaje: number, record: number, semilla: number): void {
  const L = 1080;
  const g = ctx.createLinearGradient(0, 0, 0, L);
  g.addColorStop(0, '#0B1226'); g.addColorStop(1, '#1F2F57');
  ctx.fillStyle = g; ctx.fillRect(0, 0, L, L);
  ctx.fillStyle = '#121C38'; ctx.fillRect(0, 860, L, 220);
  ctx.strokeStyle = '#3DDBD9'; ctx.lineWidth = 6; ctx.setLineDash([40, 22]);
  ctx.beginPath(); ctx.moveTo(0, 864); ctx.lineTo(L, 864); ctx.stroke(); ctx.setLineDash([]);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lineas: [string, number, string, string, number][] = [
    ['Sin Conexión', 130, 'bold', '#FFC857', 180],
    [`Puntaje ${puntaje}`, 150, 'bold', '#FFFFFF', 440],
    [`Récord ${record}`, 80, 'normal', '#3DDBD9', 600],
    [`Semilla ${semilla}`, 56, 'normal', '#9FB4E8', 710],
    [FRASE, 46, 'italic', '#FFB3BD', 800],
  ];
  for (const [txt, tam, peso, col, y] of lineas) {
    ctx.fillStyle = col;
    ajustar(ctx, txt, 960, tam, peso);
    ctx.fillText(txt, L / 2, y);
  }
}

export function descargarTarjeta(puntaje: number, record: number, semilla: number): void {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1080;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  dibujarTarjeta(ctx, puntaje, record, semilla);
  c.toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url; a.download = `sin-conexion-${puntaje}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
