import type { Estado, Obstaculo } from '../engine/runner.ts';
import { ALTO_AGACHADO, ALTO_PIE, JUGADOR_ANCHO, JUGADOR_X } from '../engine/runner.ts';

// Vista lógica: 1100 x 366 u (3:1). El suelo (y = 0) está en SUELO_Y.
export const VISTA_W = 1100;
export const VISTA_H = 366;
const SUELO_Y = 306;

export const PALETA = {
  cielo1: '#0B1026',
  cielo2: '#1B1F4A',
  luna: '#E9E4C8',
  estrella: '#8F9BD6',
  suelo: '#141833',
  linea: '#3A4180',
  cable: '#FFB703',
  enchufe: '#00E5C7',
  enchufeOscuro: '#00917F',
  router: '#4A3F6B',
  routerLuz: '#FF4D6D',
  nube: '#6C7AA8',
  texto: '#F4F1DE',
};

function ajustarTexto(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tam: number, maxAncho: number, color: string): void {
  let t = tam;
  ctx.font = `700 ${t}px system-ui, sans-serif`;
  while (ctx.measureText(texto).width > maxAncho && t > 6) {
    t -= 1;
    ctx.font = `700 ${t}px system-ui, sans-serif`;
  }
  ctx.fillStyle = color;
  ctx.fillText(texto, x, y);
}

function fondo(ctx: CanvasRenderingContext2D, e: Estado): void {
  const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y);
  g.addColorStop(0, PALETA.cielo1);
  g.addColorStop(1, PALETA.cielo2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VISTA_W, VISTA_H);
  // estrellas fijas con parallax suave
  ctx.fillStyle = PALETA.estrella;
  for (let i = 0; i < 40; i++) {
    const x = (((i * 197) % VISTA_W) - e.distancia * 0.05 * (1 + (i % 3))) % VISTA_W;
    const xx = x < 0 ? x + VISTA_W : x;
    const y = 12 + ((i * 53) % 190);
    ctx.fillRect(xx, y, 2, 2);
  }
  ctx.fillStyle = PALETA.luna;
  ctx.beginPath();
  ctx.arc(940, 70, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETA.cielo2;
  ctx.beginPath();
  ctx.arc(952, 62, 24, 0, Math.PI * 2);
  ctx.fill();
  // suelo
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, SUELO_Y, VISTA_W, VISTA_H - SUELO_Y);
  ctx.fillStyle = PALETA.linea;
  ctx.fillRect(0, SUELO_Y, VISTA_W, 3);
  const sep = 60;
  const off = e.distancia % sep;
  for (let x = -off; x < VISTA_W; x += sep) ctx.fillRect(x, SUELO_Y + 22, 30, 3);
}

function dibujarObstaculo(ctx: CanvasRenderingContext2D, o: Obstaculo, t: number): void {
  const x = o.x;
  const yTop = SUELO_Y - (o.base + o.alto);
  if (o.tipo === 'suelo') {
    // router muerto con antenas, dentro de su caja
    const antena = 14;
    ctx.fillStyle = PALETA.router;
    ctx.fillRect(x, yTop + antena, o.ancho, o.alto - antena);
    ctx.fillStyle = PALETA.linea;
    ctx.fillRect(x + 4, yTop, 3, antena);
    ctx.fillRect(x + o.ancho - 7, yTop, 3, antena);
    ctx.fillStyle = Math.floor(t / 400) % 2 === 0 ? PALETA.routerLuz : PALETA.router;
    ctx.fillRect(x + 5, yTop + antena + 8, 6, 6);
    ctx.fillStyle = PALETA.cielo1;
    ctx.fillRect(x + 5, yTop + antena + 20 > SUELO_Y ? yTop + antena + 16 : yTop + antena + 20, o.ancho - 10, 4);
  } else {
    // nube de "sin señal"
    const cx = x + o.ancho / 2;
    const cy = yTop + o.alto / 2;
    ctx.fillStyle = PALETA.nube;
    ctx.beginPath();
    ctx.ellipse(cx, cy, o.ancho / 2, o.alto / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETA.routerLuz;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 5);
    ctx.lineTo(cx + 6, cy + 5);
    ctx.moveTo(cx + 6, cy - 5);
    ctx.lineTo(cx - 6, cy + 5);
    ctx.stroke();
  }
}

function dibujarJugador(ctx: CanvasRenderingContext2D, e: Estado): void {
  const h = e.agachado ? ALTO_AGACHADO : ALTO_PIE;
  const top = SUELO_Y - e.y - h;
  const x = JUGADOR_X;
  const w = JUGADOR_ANCHO;
  const patas = e.y === 0 && e.fase === 'jugando' ? Math.floor(e.t / 90) % 2 : 0;
  // cable de cola
  ctx.strokeStyle = PALETA.cable;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 2, top + h * 0.6);
  ctx.quadraticCurveTo(x - 2, top + h * 0.9, x + 4, top + h - 6);
  ctx.stroke();
  // cuerpo del enchufe
  const cuerpoTop = top + (e.agachado ? 6 : 14);
  const cuerpoH = h - (e.agachado ? 6 : 14) - 10;
  ctx.fillStyle = PALETA.enchufe;
  ctx.fillRect(x + 6, cuerpoTop, w - 12, cuerpoH);
  // clavijas
  ctx.fillStyle = PALETA.enchufeOscuro;
  ctx.fillRect(x + 12, top, 5, cuerpoTop - top);
  ctx.fillRect(x + w - 17, top, 5, cuerpoTop - top);
  // ojo
  ctx.fillStyle = PALETA.cielo1;
  ctx.fillRect(x + w - 20, cuerpoTop + 5, 6, 6);
  // patas
  ctx.fillStyle = PALETA.enchufeOscuro;
  const py = top + h - 10;
  ctx.fillRect(x + 10, py, 8, 10 - (patas ? 4 : 0));
  ctx.fillRect(x + w - 18, py, 8, 10 - (patas ? 0 : 4));
}

function overlay(ctx: CanvasRenderingContext2D, e: Estado): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (e.fase === 'inicio') {
    ajustarTexto(ctx, 'Pulsa espacio o toca para correr', VISTA_W / 2, 120, 46, 980, PALETA.texto);
  } else if (e.fase === 'pausa') {
    ajustarTexto(ctx, 'Pausa', VISTA_W / 2, 150, 64, 980, PALETA.texto);
  } else if (e.fase === 'fin') {
    ajustarTexto(ctx, 'Sin conexión', VISTA_W / 2, 110, 64, 980, PALETA.routerLuz);
    ajustarTexto(ctx, `Puntaje ${e.puntaje}`, VISTA_W / 2, 185, 48, 980, PALETA.texto);
  }
}

export function dibujar(canvas: HTMLCanvasElement, e: Estado): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const k = canvas.width / VISTA_W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, VISTA_W, VISTA_H);
  fondo(ctx, e);
  for (const o of e.obstaculos) dibujarObstaculo(ctx, o, e.t);
  dibujarJugador(ctx, e);
  overlay(ctx, e);
}
