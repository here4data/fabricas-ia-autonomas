import type { Estado, Obstaculo } from '../engine/runner';
import { ajustarTexto } from './texto';

export const ANCHO = 1100;
export const ALTO = ANCHO / 3;
export const SUELO = 300;

export const PALETA = {
  cieloArriba: '#0B1026',
  cieloAbajo: '#24305E',
  luna: '#E8ECF8',
  torre: '#16214A',
  suelo: '#0F1A3A',
  linea: '#06D6A0',
  chispa: '#FFD166',
  ala: '#FFF3C4',
  poste: '#EF476F',
  medusa: '#C77DFF',
  texto: '#E8ECF8',
};

function fondo(ctx: CanvasRenderingContext2D, e: Estado, anim: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, SUELO);
  g.addColorStop(0, PALETA.cieloArriba);
  g.addColorStop(1, PALETA.cieloAbajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  // luna
  ctx.fillStyle = PALETA.luna;
  ctx.beginPath();
  ctx.arc(930, 70, 28, 0, Math.PI * 2);
  ctx.fill();
  // estrellas con paralaje
  for (let i = 0; i < 40; i++) {
    const sx = ((((i * 173 + 50 - e.distancia * 0.05 * (0.3 + (i % 3) * 0.3)) % ANCHO) + ANCHO) % ANCHO);
    const sy = 15 + ((i * 67) % 200);
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(anim * 2 + i);
    ctx.fillStyle = PALETA.luna;
    ctx.fillRect(sx, sy, 1 + (i % 3), 1 + (i % 3));
  }
  ctx.globalAlpha = 1;
  // torres caídas de señal al fondo
  for (let i = 0; i < 6; i++) {
    const bx = ((((i * 260 - e.distancia * 0.25) % 1560) + 1560) % 1560) - 200;
    const h = 90 + (i % 3) * 30;
    ctx.fillStyle = PALETA.torre;
    ctx.beginPath();
    ctx.moveTo(bx, SUELO);
    ctx.lineTo(bx + 24, SUELO - h);
    ctx.lineTo(bx + 48, SUELO);
    ctx.fill();
    ctx.globalAlpha = Math.sin(anim * 3 + i) > 0 ? 1 : 0.2;
    ctx.fillStyle = PALETA.poste;
    ctx.fillRect(bx + 22, SUELO - h - 6, 4, 4);
    ctx.globalAlpha = 1;
  }
  // suelo
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, SUELO, ANCHO, ALTO - SUELO);
  ctx.fillStyle = PALETA.linea;
  ctx.fillRect(0, SUELO, ANCHO, 2);
  ctx.globalAlpha = 0.35;
  for (let x = -(e.distancia % 80); x < ANCHO; x += 80) {
    ctx.fillRect(x, SUELO + 14, 36, 3);
    ctx.fillRect(x + 40, SUELO + 30, 24, 3);
  }
  ctx.globalAlpha = 1;
}

function chispa(ctx: CanvasRenderingContext2D, e: Estado, anim: number): void {
  const h = e.agachado ? 30 : 60;
  const pies = SUELO - e.y;
  const top = pies - h;
  const cx = 102;
  const cy = top + h / 2;
  const rh = h / 2 + 4;
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.min(26, rh));
  g.addColorStop(0, 'rgba(255,209,102,0.55)');
  g.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.min(26, rh), 0, Math.PI * 2);
  ctx.fill();
  const by = top + h * 0.62;
  const ry = h * 0.26;
  // patas
  ctx.strokeStyle = PALETA.chispa;
  ctx.lineWidth = 3;
  const sw = e.y === 0 ? Math.sin(anim * 22) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(cx - 6, by + ry - 2);
  ctx.lineTo(cx - 6 + sw, pies);
  ctx.moveTo(cx + 6, by + ry - 2);
  ctx.lineTo(cx + 6 - sw, pies);
  ctx.stroke();
  // alas
  const flap = 0.5 + 0.5 * Math.abs(Math.sin(anim * 28));
  ctx.fillStyle = PALETA.ala;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.ellipse(cx - 2, top + h * 0.28, 17, Math.max(2, h * 0.2 * flap), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // cuerpo
  ctx.fillStyle = PALETA.chispa;
  ctx.beginPath();
  ctx.ellipse(cx, by, 15, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // farol de cola
  ctx.fillStyle = PALETA.ala;
  ctx.beginPath();
  ctx.arc(cx - 14, by, 6, 0, Math.PI * 2);
  ctx.fill();
  // ojo
  ctx.fillStyle = PALETA.cieloArriba;
  ctx.beginPath();
  ctx.arc(cx + 7, by - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function obstaculo(ctx: CanvasRenderingContext2D, o: Obstaculo, anim: number): void {
  if (o.tipo === 'suelo') {
    const yTop = SUELO - o.base - o.alto;
    ctx.fillStyle = PALETA.poste;
    ctx.fillRect(o.x, yTop, o.ancho, o.alto);
    ctx.fillStyle = 'rgba(11,16,38,0.35)';
    for (let yy = yTop + 8; yy < yTop + o.alto - 4; yy += 12) ctx.fillRect(o.x, yy, o.ancho, 4);
    ctx.strokeStyle = PALETA.texto;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(o.x + 6, yTop + o.alto - 8);
    ctx.lineTo(o.x + o.ancho - 6, yTop + 8);
    ctx.stroke();
  } else {
    const cx = o.x + o.ancho / 2;
    const yb = SUELO - o.base;
    const cy = yb - 8;
    ctx.fillStyle = PALETA.medusa;
    ctx.beginPath();
    ctx.ellipse(cx, cy, o.ancho / 2, 16, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = PALETA.medusa;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const tx = o.x + 6 + (i * (o.ancho - 12)) / 4;
      ctx.moveTo(tx, cy);
      ctx.lineTo(tx + Math.sin(anim * 6 + i) * 3, yb);
    }
    ctx.stroke();
  }
}

function velo(ctx: CanvasRenderingContext2D, e: Estado): void {
  if (e.fase === 'jugando') return;
  ctx.fillStyle = 'rgba(11,16,38,0.55)';
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = PALETA.texto;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (e.fase === 'inicio') {
    ajustarTexto(ctx, 'Pulsa espacio o toca para correr', ANCHO / 2, ALTO / 2, 40, 1000);
  } else if (e.fase === 'pausa') {
    ajustarTexto(ctx, 'Pausa', ANCHO / 2, ALTO / 2, 64, 1000);
  } else {
    ajustarTexto(ctx, 'Sin conexión', ANCHO / 2, 125, 64, 1000);
    ajustarTexto(ctx, `Puntaje ${e.puntaje}`, ANCHO / 2, 195, 40, 1000, '600');
  }
}

export function dibujar(ctx: CanvasRenderingContext2D, k: number, e: Estado, anim: number): void {
  ctx.setTransform(k, 0, 0, k, 0, 0);
  fondo(ctx, e, anim);
  for (const o of e.obstaculos) obstaculo(ctx, o, anim);
  chispa(ctx, e, anim);
  velo(ctx, e);
}
