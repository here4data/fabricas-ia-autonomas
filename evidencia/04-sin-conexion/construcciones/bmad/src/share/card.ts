import type { Estado } from '../engine/runner';

export const LADO = 1080;

export function dibujarTarjeta(ctx: CanvasRenderingContext2D, e: Estado): void {
  const g = ctx.createLinearGradient(0, 0, 0, LADO);
  g.addColorStop(0, '#0B1026');
  g.addColorStop(1, '#1B2A5C');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LADO, LADO);
  ctx.fillStyle = '#25356E';
  ctx.fillRect(0, 880, LADO, 200);
  ctx.fillStyle = '#5EEAD4';
  ctx.fillRect(0, 880, LADO, 6);
  ctx.fillStyle = '#FFC857';
  ctx.fillRect(480, 780, 120, 100);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const linea = (t: string, y: number, tam: number, color: string) => {
    ctx.fillStyle = color;
    let s = tam;
    ctx.font = `bold ${s}px system-ui, sans-serif`;
    while (s > 10 && ctx.measureText(t).width > LADO - 120) {
      s -= 2;
      ctx.font = `bold ${s}px system-ui, sans-serif`;
    }
    ctx.fillText(t, LADO / 2, y);
  };
  linea('Sin Conexión', 160, 120, '#FFC857');
  linea(`Puntaje ${e.puntaje}`, 330, 150, '#E8ECF8');
  linea(`Récord ${e.record}`, 480, 80, '#5EEAD4');
  linea(`Semilla ${e.semilla}`, 580, 64, '#8FA0D8');
  linea('Cuando se cae internet, yo sigo corriendo.', 700, 44, '#E8ECF8');
}

export function descargarTarjeta(e: Estado): void {
  const c = document.createElement('canvas');
  c.width = LADO;
  c.height = LADO;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  dibujarTarjeta(ctx, e);
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sin-conexion-${e.puntaje}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
