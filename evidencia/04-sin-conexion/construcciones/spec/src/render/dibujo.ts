import type { Estado, Obstaculo } from '../engine/runner.ts';

export const VISTA_W = 900;
export const VISTA_H = 300;
const SUELO_Y = 250;
const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const PALETA = {
  noche: '#0B1026',
  cielo: '#1B2A5C',
  ciudad: '#141D45',
  suelo: '#2A3A7A',
  chispa: '#FFC93C',
  alerta: '#FF5D73',
  senal: '#5CE1E6',
  tormenta: '#8E7CFF',
  texto: '#E8ECFF',
} as const;

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function textoAjustado(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tam: number, maxW: number, peso = '700') {
  let t = tam;
  ctx.font = `${peso} ${t}px ${FUENTE}`;
  while (ctx.measureText(texto).width > maxW && t > 8) {
    t -= 1;
    ctx.font = `${peso} ${t}px ${FUENTE}`;
  }
  ctx.fillText(texto, x, y);
}

function fondo(ctx: CanvasRenderingContext2D, distancia: number) {
  const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y);
  g.addColorStop(0, PALETA.noche);
  g.addColorStop(1, PALETA.cielo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VISTA_W, VISTA_H);

  ctx.fillStyle = PALETA.texto;
  for (let i = 0; i < 40; i++) {
    const x = (hash(i) * 1000 - distancia * 0.02) % 900;
    const xx = x < 0 ? x + 900 : x;
    ctx.globalAlpha = 0.25 + hash(i + 99) * 0.5;
    ctx.fillRect(xx, 10 + hash(i + 50) * 120, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Horizonte de edificios sin luz, con parallax.
  ctx.fillStyle = PALETA.ciudad;
  const paso = 60;
  const desp = (distancia * 0.15) % paso;
  const base = Math.floor((distancia * 0.15) / paso);
  for (let i = -1; i < 17; i++) {
    const k = base + i;
    const h = 40 + hash(k) * 90;
    ctx.fillRect(i * paso - desp, SUELO_Y - h, paso - 6, h);
  }
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, SUELO_Y, VISTA_W, VISTA_H - SUELO_Y);
  ctx.fillStyle = PALETA.senal;
  ctx.fillRect(0, SUELO_Y, VISTA_W, 3);
  ctx.fillStyle = PALETA.noche;
  const d2 = (distancia * 1) % 60;
  for (let x = -60; x < VISTA_W + 60; x += 60) ctx.fillRect(x - d2, SUELO_Y + 22, 28, 4);
}

function obstaculo(ctx: CanvasRenderingContext2D, o: Obstaculo) {
  const top = SUELO_Y - o.base - o.alto;
  if (o.tipo === 'suelo') {
    ctx.fillStyle = PALETA.alerta;
    ctx.fillRect(o.x, top, o.ancho, o.alto);
    ctx.fillStyle = PALETA.noche;
    ctx.fillRect(o.x + 4, top + 4, o.ancho - 8, 5);
    ctx.fillRect(o.x + 4, top + o.alto - 9, o.ancho - 8, 5);
    ctx.fillStyle = PALETA.chispa;
    ctx.fillRect(o.x + o.ancho / 2 - 3, top + 12, 6, Math.max(6, o.alto - 26));
  } else {
    const cx = o.x + o.ancho / 2;
    const cy = top + o.alto / 2;
    ctx.fillStyle = PALETA.tormenta;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, o.ancho / 2, o.alto / 2 - 4, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 9, cy - 1, 11, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 8, cy - 2, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETA.chispa;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(o.x + 8, top + o.alto - 3);
    ctx.lineTo(o.x + o.ancho - 8, top + 3);
    ctx.stroke();
  }
}

function personaje(ctx: CanvasRenderingContext2D, e: Estado) {
  const x = 80;
  const pies = SUELO_Y - e.y;
  const fase = Math.floor(e.distancia / 18) % 2;
  const enSuelo = e.y === 0;
  ctx.fillStyle = PALETA.chispa;
  if (e.agachado) {
    // Chispa rodando: cuerpo compacto dentro de la caja de 44x30.
    ctx.beginPath();
    ctx.ellipse(x + 22, pies - 14, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETA.noche;
    ctx.fillRect(x + 28, pies - 20, 6, 6);
    return;
  }
  // Piernas
  ctx.fillStyle = PALETA.senal;
  const l1 = enSuelo ? (fase ? 0 : 8) : 4;
  const l2 = enSuelo ? (fase ? 8 : 0) : 4;
  ctx.fillRect(x + 10, pies - 20 + 0, 8, 20 - l1);
  ctx.fillRect(x + 26, pies - 20 + 0, 8, 20 - l2);
  // Cuerpo
  ctx.fillStyle = PALETA.cielo;
  ctx.strokeStyle = PALETA.senal;
  ctx.lineWidth = 2;
  ctx.fillRect(x + 8, pies - 40, 28, 22);
  ctx.strokeRect(x + 8, pies - 40, 28, 22);
  // Cabeza-bombilla
  ctx.fillStyle = PALETA.chispa;
  ctx.beginPath();
  ctx.arc(x + 22, pies - 46, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETA.noche;
  ctx.fillRect(x + 25, pies - 50, 4, 5);
  ctx.fillRect(x + 17, pies - 40, 10, 3);
}

export function dibujar(ctx: CanvasRenderingContext2D, anchoPx: number, e: Estado) {
  const s = anchoPx / VISTA_W;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fondo(ctx, e.distancia);
  for (const o of e.obstaculos) obstaculo(ctx, o);
  personaje(ctx, e);

  if (e.fase === 'jugando') return;
  ctx.fillStyle = 'rgba(11,16,38,0.72)';
  ctx.fillRect(0, 70, VISTA_W, 130);
  ctx.fillStyle = PALETA.texto;
  const cx = VISTA_W / 2;
  if (e.fase === 'inicio') {
    textoAjustado(ctx, 'Pulsa espacio o toca para correr', cx, 135, 38, 840);
  } else if (e.fase === 'pausa') {
    textoAjustado(ctx, 'Pausa', cx, 135, 52, 840);
  } else {
    ctx.fillStyle = PALETA.alerta;
    textoAjustado(ctx, 'Sin conexión', cx, 108, 48, 840);
    ctx.fillStyle = PALETA.texto;
    textoAjustado(ctx, `Puntaje ${e.puntaje}`, cx, 160, 36, 840, '600');
  }
}
