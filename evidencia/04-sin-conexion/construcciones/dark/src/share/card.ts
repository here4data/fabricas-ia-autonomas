import type { Estado } from '../engine/runner.ts';

const TAM = 1080;

function texto(ctx: CanvasRenderingContext2D, t: string, y: number, tam: number, color: string): void {
  let s = tam;
  ctx.font = `700 ${s}px system-ui, sans-serif`;
  while (ctx.measureText(t).width > TAM - 120 && s > 10) {
    s -= 2;
    ctx.font = `700 ${s}px system-ui, sans-serif`;
  }
  ctx.fillStyle = color;
  ctx.fillText(t, TAM / 2, y);
}

export function crearTarjeta(e: Estado): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = TAM;
  c.height = TAM;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createLinearGradient(0, 0, 0, TAM);
  g.addColorStop(0, '#0B1026');
  g.addColorStop(1, '#1B1F4A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TAM, TAM);
  ctx.fillStyle = '#00E5C7';
  ctx.fillRect(60, 60, TAM - 120, 8);
  ctx.fillRect(60, TAM - 68, TAM - 120, 8);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  texto(ctx, 'Sin Conexión', 220, 120, '#F4F1DE');
  texto(ctx, `Puntaje ${e.puntaje}`, 440, 130, '#FFB703');
  texto(ctx, `Récord ${e.record}`, 590, 80, '#00E5C7');
  texto(ctx, `Semilla ${e.semilla}`, 700, 56, '#8F9BD6');
  texto(ctx, 'Se cayó el wifi, yo seguí corriendo.', 860, 48, '#F4F1DE');
  return c;
}

export function descargarTarjeta(e: Estado): void {
  const c = crearTarjeta(e);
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
