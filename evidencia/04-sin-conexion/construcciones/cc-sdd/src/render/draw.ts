// Dibujo de la escena. Tema "Apagón": un robot de cable suelto cruza una ciudad sin señal.
import type { Estado } from '../engine/runner.ts';
import { JUGADOR_ANCHO, JUGADOR_X } from '../engine/runner.ts';

export const MUNDO_ANCHO = 1100;
export const MUNDO_ALTO = MUNDO_ANCHO / 3;
const SUELO_MARGEN = 56; // u entre el suelo y el borde inferior

export const PALETA = {
  cielo: '#0B1026',
  cieloAlto: '#161E45',
  ciudad: '#1B2A4A',
  suelo: '#243B63',
  lineaSuelo: '#4F6D9F',
  robot: '#FFC857',
  robotOscuro: '#C9922A',
  ojo: '#0B1026',
  caja: '#FF5D73',
  cajaOscura: '#B53A50',
  ruido: '#7CE0D3',
  texto: '#F4F1DE',
} as const;

const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/** Dibuja `texto` centrado reduciendo el cuerpo hasta que quepa en `max` px. */
export function textoAjustado(
  ctx: CanvasRenderingContext2D, texto: string, x: number, y: number,
  px: number, max: number, peso = '700', alinear: CanvasTextAlign = 'center',
): void {
  let tam = px;
  ctx.font = `${peso} ${tam}px ${FUENTE}`;
  while (tam > 6 && ctx.measureText(texto).width > max) {
    tam -= 1;
    ctx.font = `${peso} ${tam}px ${FUENTE}`;
  }
  ctx.textAlign = alinear;
  ctx.fillText(texto, x, y);
}

function caja(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.fill();
}

export function dibujar(
  ctx: CanvasRenderingContext2D, e: Estado, anchoCss: number, dpr: number, ahora: number,
): void {
  const W = Math.round(anchoCss * dpr);
  const H = Math.round((anchoCss / 3) * dpr);
  const k = W / MUNDO_ANCHO; // px de lienzo por unidad
  const sueloY = H - SUELO_MARGEN * k;
  const mundoY = (yu: number): number => sueloY - yu * k;

  // Cielo
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETA.cieloAlto);
  g.addColorStop(1, PALETA.cielo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Ciudad apagada con parallax (decorativa)
  const desp = (e.distancia * 0.2) % 160;
  ctx.fillStyle = PALETA.ciudad;
  for (let i = -1; i < MUNDO_ANCHO / 80 + 2; i++) {
    const bx = i * 80 - (desp % 80);
    const bh = 40 + ((i * 37) % 5 + 5) % 5 * 14 + 30;
    ctx.fillRect(bx * k, sueloY - bh * k, 60 * k, bh * k);
  }

  // Suelo
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, sueloY, W, H - sueloY);
  ctx.fillStyle = PALETA.lineaSuelo;
  ctx.fillRect(0, sueloY, W, Math.max(1, 3 * k));
  const marca = e.distancia % 60;
  for (let x = -marca; x < MUNDO_ANCHO; x += 60) ctx.fillRect(x * k, sueloY + 22 * k, 24 * k, Math.max(1, 3 * k));

  // Obstáculos (dentro de su caja de colisión)
  for (const o of e.obstaculos) {
    if (o.tipo === 'suelo') {
      ctx.fillStyle = PALETA.caja;
      caja(ctx, o.x * k, mundoY(o.alto), o.ancho * k, o.alto * k, 5 * k);
      ctx.fillStyle = PALETA.cajaOscura;
      for (let yy = 10; yy < o.alto - 4; yy += 12) ctx.fillRect((o.x + 4) * k, mundoY(yy + 3), (o.ancho - 8) * k, 3 * k);
    } else {
      const flota = Math.sin(ahora / 160 + o.x / 50) * 1.5;
      ctx.fillStyle = PALETA.ruido;
      caja(ctx, o.x * k, mundoY(o.base + o.alto + flota), o.ancho * k, o.alto * k, 10 * k);
      ctx.fillStyle = PALETA.cielo;
      for (let i = 0; i < 4; i++) ctx.fillRect((o.x + 7 + i * 10) * k, mundoY(o.base + o.alto - 6 + flota + (i % 2) * 6), 5 * k, 4 * k);
    }
  }

  // Robot Cablín (cabe dentro de la caja del jugador)
  const h = e.agachado ? 30 : 60;
  const px = JUGADOR_X * k;
  const top = mundoY(e.y + h);
  const w = JUGADOR_ANCHO * k;
  ctx.fillStyle = PALETA.robot;
  caja(ctx, px + 2 * k, top + (e.agachado ? 2 : 10) * k, w - 4 * k, (h - (e.agachado ? 4 : 12)) * k, 8 * k);
  ctx.fillStyle = PALETA.robotOscuro;
  ctx.fillRect(px + 2 * k, mundoY(e.y) - 6 * k, w - 4 * k, 5 * k);
  ctx.fillStyle = PALETA.ojo;
  ctx.fillRect(px + 26 * k, top + (e.agachado ? 8 : 20) * k, 8 * k, 8 * k);
  if (!e.agachado) {
    // antena con enchufe suelto
    ctx.strokeStyle = PALETA.robot;
    ctx.lineWidth = Math.max(1, 2 * k);
    ctx.beginPath();
    ctx.moveTo(px + 22 * k, top + 10 * k);
    ctx.lineTo(px + 22 * k, top + 2 * k);
    ctx.stroke();
    ctx.fillStyle = PALETA.ruido;
    ctx.fillRect(px + 19 * k, top + 0 * k, 6 * k, 4 * k);
  }

  // Textos de fase (todos medidos para caber en el lienzo)
  const cx = W / 2;
  const cy = H / 2;
  const maxT = W * 0.9;
  ctx.fillStyle = PALETA.texto;
  ctx.textBaseline = 'middle';
  const u = dpr; // 1 px CSS
  if (e.fase === 'inicio') {
    textoAjustado(ctx, 'Pulsa espacio o toca para correr', cx, cy - 10 * u, 24 * u, maxT);
  } else if (e.fase === 'pausa') {
    textoAjustado(ctx, 'Pausa', cx, cy - 10 * u, 30 * u, maxT);
  } else if (e.fase === 'fin') {
    textoAjustado(ctx, 'Sin conexión', cx, cy - 28 * u, 30 * u, maxT);
    textoAjustado(ctx, `Puntaje ${e.puntaje}`, cx, cy + 4 * u, 20 * u, maxT, '600');
  }
}
