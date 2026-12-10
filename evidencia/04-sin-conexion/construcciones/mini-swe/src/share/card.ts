import type { Estado } from '../engine/runner';
import { PALETA } from '../render/escena';
import { ajustarTexto } from '../render/texto';

export const FRASE = 'Sin señal, pero la chispa sigue corriendo.';

export function crearTarjeta(e: Estado): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1080;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 1080);
  g.addColorStop(0, PALETA.cieloArriba);
  g.addColorStop(1, PALETA.cieloAbajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = PALETA.luna;
  ctx.beginPath();
  ctx.arc(880, 170, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, 900, 1080, 180);
  ctx.fillStyle = PALETA.linea;
  ctx.fillRect(0, 900, 1080, 5);
  ctx.fillStyle = PALETA.chispa;
  ctx.beginPath();
  ctx.ellipse(540, 860, 40, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETA.texto;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ajustarTexto(ctx, 'Sin Conexión', 540, 200, 120, 920);
  ctx.fillStyle = PALETA.chispa;
  ajustarTexto(ctx, `Puntaje ${e.puntaje}`, 540, 400, 150, 920);
  ctx.fillStyle = PALETA.texto;
  ajustarTexto(ctx, `Récord ${e.record}`, 540, 540, 80, 920, '600');
  ajustarTexto(ctx, `Semilla ${e.semilla}`, 540, 640, 64, 920, '500');
  ajustarTexto(ctx, FRASE, 540, 740, 44, 920, '500');
  return c;
}

export function descargarTarjeta(e: Estado): void {
  const c = crearTarjeta(e);
  const nombre = `sin-conexion-${e.puntaje}.png`;
  c.toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, 'image/png');
}
