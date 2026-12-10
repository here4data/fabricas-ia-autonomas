import type { Estado, Obstaculo } from '../engine/runner.ts';

/*
 * Dibujo del canvas. Mundo visible: 900 u de ancho x 300 u de alto; el suelo está 44 u sobre el borde inferior.
 * Todo lo dibujado queda dentro de las cajas de colisión de §4.4 (nunca más grande).
 */
const ANCHO_MUNDO = 900;
const SUELO = 44;

export const PALETA = {
  cieloAlto: '#0B1020',
  cieloBajo: '#1B2347',
  luna: '#F4F1DE',
  torre: '#141C38',
  suelo: '#1E2A4A',
  cable: '#3A4A7A',
  ping: '#FFD166',
  pingOscuro: '#C99A2E',
  antena: '#EF476F',
  bobina: '#06D6A0',
  bobinaOscura: '#049A73',
  dron: '#8E7DFF',
  dronOscuro: '#5B4BD1',
  texto: '#E8ECFF',
} as const;

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function dibujar(
  ctx: CanvasRenderingContext2D, e: Estado, pw: number, ph: number, cssW: number, ahora: number,
): void {
  const k = pw / ANCHO_MUNDO; // píxeles de bitmap por u
  const sueloY = ph - SUELO * k;
  const sy = (yu: number) => sueloY - yu * k;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // cielo
  const g = ctx.createLinearGradient(0, 0, 0, ph);
  g.addColorStop(0, PALETA.cieloAlto);
  g.addColorStop(1, PALETA.cieloBajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, pw, ph);
  // estrellas fijas (hash entero, sin Math.random)
  ctx.fillStyle = PALETA.texto;
  for (let i = 0; i < 36; i++) {
    const hx = (Math.imul(i + 1, 2654435761) >>> 0) % 1000;
    const hy = (Math.imul(i + 7, 40503) >>> 0) % 1000;
    const px = (((hx / 1000) * ANCHO_MUNDO - e.distancia * 0.05) % ANCHO_MUNDO + ANCHO_MUNDO) % ANCHO_MUNDO;
    const py = (hy / 1000) * (sueloY * 0.6);
    ctx.globalAlpha = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(ahora / 600 + i));
    ctx.fillRect(px * k, py, Math.max(1, k * 1.6), Math.max(1, k * 1.6));
  }
  ctx.globalAlpha = 1;
  // luna
  ctx.fillStyle = PALETA.luna;
  ctx.beginPath();
  ctx.arc(pw * 0.82, ph * 0.22, ph * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // torres de señal apagadas (parallax)
  for (let i = 0; i < 9; i++) {
    const ancho = 36 + ((i * 37) % 30);
    const alto = 60 + ((i * 53) % 70);
    const x0 = i * 130 - ((e.distancia * 0.25) % 130) - 130 + 130;
    const px = ((x0 % (9 * 130)) + 9 * 130) % (9 * 130) - 130;
    rect(ctx, px * k, sueloY - alto * k, ancho * k, alto * k, PALETA.torre);
    rect(ctx, (px + ancho / 2 - 1) * k, sueloY - (alto + 18) * k, 2 * k, 18 * k, PALETA.torre);
    if (Math.floor(ahora / 700 + i) % 2 === 0) rect(ctx, (px + ancho / 2 - 2) * k, sueloY - (alto + 22) * k, 4 * k, 4 * k, PALETA.antena);
  }
  // suelo y cable punteado
  rect(ctx, 0, sueloY, pw, ph - sueloY, PALETA.suelo);
  rect(ctx, 0, sueloY, pw, Math.max(1, 2 * k), PALETA.cable);
  ctx.fillStyle = PALETA.cable;
  const off = e.distancia % 60;
  for (let x = -60; x < ANCHO_MUNDO + 60; x += 60) {
    ctx.fillRect((x - off) * k, sueloY + 18 * k, 30 * k, Math.max(1, 3 * k));
  }
  // obstáculos
  for (const o of e.obstaculos) dibujarObstaculo(ctx, o, k, sy);
  // jugador
  dibujarPing(ctx, e, k, sy);
  // atenuado fuera de juego para que el texto HTML se lea
  if (e.fase !== 'jugando') {
    ctx.fillStyle = 'rgba(11,16,32,0.55)';
    ctx.fillRect(0, 0, pw, ph);
  }
  void cssW;
}

function dibujarObstaculo(ctx: CanvasRenderingContext2D, o: Obstaculo, k: number, sy: (y: number) => number): void {
  const x = o.x * k;
  const w = o.ancho * k;
  const top = sy(o.base + o.alto);
  const h = o.alto * k;
  if (o.tipo === 'suelo') {
    // carrete de cable: cuerpo con bandas
    rect(ctx, x, top, w, h, PALETA.bobina);
    const bandas = Math.max(2, Math.round(o.alto / 12));
    for (let i = 1; i < bandas; i++) rect(ctx, x, top + (h * i) / bandas, w, Math.max(1, 2 * k), PALETA.bobinaOscura);
    rect(ctx, x, top, w, Math.max(1, 4 * k), PALETA.bobinaOscura);
    rect(ctx, x + w * 0.4, top + h * 0.25, w * 0.2, h * 0.2, PALETA.cieloAlto);
  } else {
    // dron de señal rota
    rect(ctx, x, top + h * 0.35, w, h * 0.65, PALETA.dron);
    rect(ctx, x, top, w * 0.35, Math.max(1, 3 * k), PALETA.dronOscuro);
    rect(ctx, x + w * 0.65, top, w * 0.35, Math.max(1, 3 * k), PALETA.dronOscuro);
    rect(ctx, x + w * 0.12, top + h * 0.12, Math.max(1, 2 * k), h * 0.28, PALETA.dronOscuro);
    rect(ctx, x + w * 0.85, top + h * 0.12, Math.max(1, 2 * k), h * 0.28, PALETA.dronOscuro);
    rect(ctx, x + w * 0.4, top + h * 0.5, w * 0.2, h * 0.3, PALETA.antena);
  }
}

function dibujarPing(ctx: CanvasRenderingContext2D, e: Estado, k: number, sy: (y: number) => number): void {
  const x = 80 * k;
  const w = 44 * k;
  const alto = e.agachado ? 30 : 60;
  const top = sy(e.y + alto);
  const h = alto * k;
  const fin = e.fase === 'fin';
  const paso = Math.floor(e.distancia / 14) % 2 === 0;
  if (e.agachado) {
    // compacto: cuerpo ancho y bajo
    rect(ctx, x, top + h * 0.2, w, h * 0.8, PALETA.ping);
    rect(ctx, x, top + h * 0.2, w, Math.max(1, 3 * k), PALETA.pingOscuro);
  } else {
    // piernas animadas (14 u), torso (34 u), antena (12 u)
    const pierna = 14 * k;
    const piernaY = top + h - pierna;
    if (e.y > 0) {
      rect(ctx, x + 6 * k, piernaY, 10 * k, pierna * 0.7, PALETA.pingOscuro);
      rect(ctx, x + 28 * k, piernaY, 10 * k, pierna * 0.7, PALETA.pingOscuro);
    } else {
      rect(ctx, x + 6 * k, piernaY, 10 * k, paso ? pierna : pierna * 0.6, PALETA.pingOscuro);
      rect(ctx, x + 28 * k, piernaY, 10 * k, paso ? pierna * 0.6 : pierna, PALETA.pingOscuro);
    }
    rect(ctx, x, top + 12 * k, w, 34 * k, PALETA.ping);
    rect(ctx, x + w / 2 - 1.5 * k, top, 3 * k, 12 * k, PALETA.pingOscuro);
    rect(ctx, x + w / 2 - 4 * k, top, 8 * k, 5 * k, fin ? PALETA.cable : PALETA.antena);
  }
  // ojo
  const ojoY = top + (e.agachado ? h * 0.35 : 20 * k);
  rect(ctx, x + w - 18 * k, ojoY, 12 * k, 9 * k, PALETA.cieloAlto);
  if (!fin) rect(ctx, x + w - 12 * k, ojoY + k, 4 * k, 4 * k, PALETA.texto);
}
