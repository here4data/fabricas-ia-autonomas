import { PALETA, textoAjustado } from '../render/draw.ts';

export interface DatosTarjeta { puntaje: number; record: number; semilla: number }

export const FRASE = 'Sin señal, pero yo sigo corriendo.';

export function dibujarTarjeta(ctx: CanvasRenderingContext2D, d: DatosTarjeta): void {
  const S = 1080;
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, PALETA.cieloAlto);
  g.addColorStop(1, PALETA.cielo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, 860, S, 220);
  ctx.fillStyle = PALETA.lineaSuelo;
  ctx.fillRect(0, 860, S, 8);
  // robot
  ctx.fillStyle = PALETA.robot;
  ctx.beginPath(); ctx.roundRect(150, 740, 100, 120, 20); ctx.fill();
  ctx.fillStyle = PALETA.ojo;
  ctx.fillRect(205, 775, 22, 22);
  // caja
  ctx.fillStyle = PALETA.caja;
  ctx.beginPath(); ctx.roundRect(780, 780, 100, 80, 12); ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETA.texto;
  textoAjustado(ctx, 'Sin Conexión', S / 2, 180, 120, S * 0.86);
  ctx.fillStyle = PALETA.robot;
  textoAjustado(ctx, `Puntaje ${d.puntaje}`, S / 2, 400, 150, S * 0.86);
  ctx.fillStyle = PALETA.texto;
  textoAjustado(ctx, `Récord ${d.record}`, S / 2, 550, 80, S * 0.86, '600');
  textoAjustado(ctx, `Semilla ${d.semilla}`, S / 2, 640, 56, S * 0.86, '500');
  ctx.fillStyle = PALETA.ruido;
  textoAjustado(ctx, FRASE, S / 2, 960, 48, S * 0.86, '500');
}

export function descargarTarjeta(d: DatosTarjeta): void {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1080;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  dibujarTarjeta(ctx, d);
  const a = document.createElement('a');
  a.download = `sin-conexion-${d.puntaje}.png`;
  a.href = c.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}
