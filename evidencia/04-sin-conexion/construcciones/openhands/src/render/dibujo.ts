import type { Estado } from '../engine/runner';

/** Paleta "Cable Suelto" (ver DISENO.md). */
export const PALETA = {
  cieloAlto: '#0B1226',
  cieloBajo: '#1F2F57',
  suelo: '#121C38',
  cable: '#3DDBD9',
  enchufe: '#FFC857',
  puntas: '#E8EEF7',
  torre: '#FF5D73',
  torreClara: '#FFB3BD',
  nube: '#7C4DFF',
  rayo: '#FFD166',
  estrella: '#9FB4E8',
} as const;

export const ANCHO_MUNDO = 1100;
const SUELO_ABAJO = 70; // u entre el suelo y el borde inferior

function estrellas(ctx: CanvasRenderingContext2D, dist: number, altoMundo: number): void {
  ctx.fillStyle = PALETA.estrella;
  for (let i = 0; i < 40; i++) {
    const capa = 0.04 + (i % 3) * 0.03;
    const x = (((i * 211) % 1100) - dist * capa) % 1100;
    const xx = x < 0 ? x + 1100 : x;
    const y = 10 + ((i * 97) % Math.max(10, altoMundo - SUELO_ABAJO - 90));
    ctx.globalAlpha = 0.4 + (i % 4) * 0.15;
    ctx.fillRect(xx, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function iconoSinSenal(ctx: CanvasRenderingContext2D, dist: number): void {
  const cx = 930 - ((dist * 0.02) % 60), cy = 150;
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = PALETA.cable;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let r = 22; r <= 66; r += 22) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
  }
  ctx.fillStyle = PALETA.cable;
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETA.torre;
  ctx.beginPath(); ctx.moveTo(cx - 50, cy - 70); ctx.lineTo(cx + 50, cy + 20); ctx.stroke();
  ctx.restore();
}

function jugador(ctx: CanvasRenderingContext2D, gy: number, e: Estado): void {
  const x = 80;
  const base = gy - e.y; // y de pantalla de los pies
  ctx.fillStyle = PALETA.puntas;
  if (e.agachado) {
    // cuerpo aplastado (caja 44 x 30), puntas hacia delante
    ctx.fillRect(124, base - 22, 2, 4); ctx.fillRect(124, base - 12, 2, 4);
    ctx.fillStyle = PALETA.enchufe;
    ctx.beginPath(); ctx.roundRect(x + 1, base - 28, 42, 22, 8); ctx.fill();
    ojo(ctx, x + 32, base - 19);
    patas(ctx, x, base, e, 6);
  } else {
    // puntas sobre el cuerpo, dentro de la caja de 60
    ctx.fillRect(x + 11, base - 59, 5, 14); ctx.fillRect(x + 28, base - 59, 5, 14);
    ctx.fillStyle = PALETA.enchufe;
    ctx.beginPath(); ctx.roundRect(x + 2, base - 50, 40, 40, 10); ctx.fill();
    ojo(ctx, x + 30, base - 34);
    patas(ctx, x, base, e, 10);
  }
}

function ojo(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETA.cieloAlto; ctx.beginPath(); ctx.arc(x + 2, y, 3, 0, Math.PI * 2); ctx.fill();
}

function patas(ctx: CanvasRenderingContext2D, x: number, base: number, e: Estado, alto: number): void {
  ctx.strokeStyle = PALETA.puntas; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const fase = Math.sin(e.distancia / 14);
  const aire = e.y > 0;
  const a = aire ? 0 : fase * 8, b = aire ? 0 : -fase * 8;
  ctx.beginPath();
  ctx.moveTo(x + 14, base - alto); ctx.lineTo(x + 14 + a, base - (aire ? alto - 4 : 3));
  ctx.moveTo(x + 30, base - alto); ctx.lineTo(x + 30 + b, base - (aire ? alto - 4 : 3));
  ctx.stroke();
}

function torre(ctx: CanvasRenderingContext2D, gy: number, x: number, ancho: number, alto: number): void {
  ctx.fillStyle = PALETA.torre;
  ctx.fillRect(x, gy - 10, ancho, 10);
  const m = x + ancho / 2;
  ctx.beginPath();
  ctx.moveTo(x + 3, gy - 10); ctx.lineTo(m - 4, gy - alto); ctx.lineTo(m + 4, gy - alto + 6); ctx.lineTo(x + ancho - 3, gy - 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETA.torreClara; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let yy = gy - 16; yy > gy - alto + 8; yy -= 11) { ctx.moveTo(x + 8, yy); ctx.lineTo(x + ancho - 8, yy - 8); }
  ctx.stroke();
}

function nube(ctx: CanvasRenderingContext2D, gy: number, x: number, ancho: number, alto: number, base: number): void {
  const y0 = gy - base - alto;
  ctx.fillStyle = PALETA.nube;
  ctx.beginPath(); ctx.ellipse(x + ancho / 2, y0 + alto * 0.55, ancho / 2, alto * 0.4, 0, 0, Math.PI * 2);
  ctx.ellipse(x + ancho * 0.35, y0 + alto * 0.42, ancho * 0.22, alto * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(x + ancho * 0.62, y0 + alto * 0.38, ancho * 0.2, alto * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETA.rayo;
  ctx.beginPath();
  ctx.moveTo(x + ancho * 0.52, y0 + alto * 0.3); ctx.lineTo(x + ancho * 0.4, y0 + alto * 0.7);
  ctx.lineTo(x + ancho * 0.5, y0 + alto * 0.7); ctx.lineTo(x + ancho * 0.44, y0 + alto);
  ctx.lineTo(x + ancho * 0.62, y0 + alto * 0.55); ctx.lineTo(x + ancho * 0.52, y0 + alto * 0.55);
  ctx.closePath(); ctx.fill();
}

/** Dibuja en unidades del mundo: el ancho visible es de 1100 u. */
export function dibujar(ctx: CanvasRenderingContext2D, pxAncho: number, pxAlto: number, e: Estado): void {
  const sc = pxAncho / ANCHO_MUNDO;
  const alto = pxAlto / sc;
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  const gy = alto - SUELO_ABAJO;
  const g = ctx.createLinearGradient(0, 0, 0, gy);
  g.addColorStop(0, PALETA.cieloAlto); g.addColorStop(1, PALETA.cieloBajo);
  ctx.fillStyle = g; ctx.fillRect(0, 0, ANCHO_MUNDO, alto);
  estrellas(ctx, e.distancia, alto);
  iconoSinSenal(ctx, e.distancia);
  ctx.fillStyle = PALETA.suelo; ctx.fillRect(0, gy, ANCHO_MUNDO, SUELO_ABAJO);
  ctx.strokeStyle = PALETA.cable; ctx.lineWidth = 3; ctx.setLineDash([26, 14]);
  ctx.lineDashOffset = e.distancia % 40;
  ctx.beginPath(); ctx.moveTo(0, gy + 2); ctx.lineTo(ANCHO_MUNDO, gy + 2); ctx.stroke();
  ctx.setLineDash([]);
  for (const o of e.obstaculos) {
    if (o.tipo === 'suelo') torre(ctx, gy, o.x, o.ancho, o.alto);
    else nube(ctx, gy, o.x, o.ancho, o.alto, o.base);
  }
  jugador(ctx, gy, e);
}
