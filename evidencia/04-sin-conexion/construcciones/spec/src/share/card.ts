import { PALETA } from '../render/dibujo.ts';

export const TARJETA = 1080;
const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const FRASE = 'La señal volvió, pero Chispa siguió corriendo a oscuras.';

function linea(ctx: CanvasRenderingContext2D, texto: string, y: number, tam: number, color: string, peso = '700') {
  const maxW = TARJETA - 160;
  let t = tam;
  ctx.font = `${peso} ${t}px ${FUENTE}`;
  while (ctx.measureText(texto).width > maxW && t > 10) {
    t -= 1;
    ctx.font = `${peso} ${t}px ${FUENTE}`;
  }
  ctx.fillStyle = color;
  ctx.fillText(texto, TARJETA / 2, y);
}

export function dibujarTarjeta(canvas: HTMLCanvasElement, puntaje: number, record: number, semilla: number) {
  canvas.width = TARJETA;
  canvas.height = TARJETA;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const g = ctx.createLinearGradient(0, 0, 0, TARJETA);
  g.addColorStop(0, PALETA.noche);
  g.addColorStop(1, PALETA.cielo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TARJETA, TARJETA);
  ctx.fillStyle = PALETA.chispa;
  ctx.beginPath();
  ctx.arc(TARJETA / 2, 250, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, 900, TARJETA, 180);
  ctx.fillStyle = PALETA.senal;
  ctx.fillRect(0, 900, TARJETA, 8);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  linea(ctx, 'Sin Conexión', 430, 110, PALETA.texto);
  linea(ctx, `Puntaje ${puntaje}`, 570, 96, PALETA.chispa);
  linea(ctx, `Récord ${record}`, 670, 64, PALETA.senal, '600');
  linea(ctx, `Semilla ${semilla}`, 750, 48, PALETA.texto, '500');
  linea(ctx, FRASE, 830, 36, PALETA.texto, '500');
}

export function descargarTarjeta(puntaje: number, record: number, semilla: number) {
  const canvas = document.createElement('canvas');
  dibujarTarjeta(canvas, puntaje, record, semilla);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sin-conexion-${puntaje}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
