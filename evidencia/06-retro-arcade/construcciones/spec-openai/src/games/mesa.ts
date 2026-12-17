import { clamp, type Punto } from '../core/types.ts';

export type Bola = Punto & { r: number; vx: number; vy: number };
export type Segmento = { a: Punto; b: Punto };
export type Contacto = { nx: number; ny: number; profundidad: number; x: number; y: number };
const punto = (x: number, y: number) => ({ x, y });
export const segmento = (ax: number, ay: number, bx: number, by: number): Segmento => ({
  a: punto(ax, ay), b: punto(bx, by),
});
export const paredes = [
  segmento(110, 437, 110, 70), segmento(110, 70, 600, 70),
  segmento(600, 70, 690, 160), segmento(690, 160, 690, 572),
  segmento(110, 437, 268, 476), segmento(620, 447, 532, 476),
  segmento(620, 215, 620, 572),
];
export const rampa = [
  segmento(490, 315, 549, 248), segmento(549, 248, 544, 168),
  segmento(522, 315, 581, 248), segmento(581, 248, 576, 168),
];
export const bumpers = [
  { x: 270, y: 220, r: 24 },
  { x: 405, y: 252, r: 26 },
  { x: 500, y: 202, r: 22 },
];
export const carriles = [punto(300, 145), punto(420, 145), punto(560, 145)];
export const semiancho = 23;
export const zonaLibre = punto(380, 310);
export const drenajePos = punto(400, 565);
export const servicio = punto(655, 530);
export const raices = [punto(276, 465), punto(524, 465)];
export const radioFlipper = 7;
export const reposo = 24 * Math.PI / 180;
// La carrera termina casi horizontal: aún recibe bolas bajas y deja libre el drenaje central.
export const activo = -8 * Math.PI / 180;

const triangulo = [punto(165, 360), punto(235, 425), punto(170, 405)];
export const slings = [triangulo, triangulo.map(p => punto(772 - p.x, p.y))];
export const caras = slings.map(vertices => vertices.map((a, i) => ({ a, b: vertices[(i + 1) % 3] })));

export function flipper(i: number, angulo: number): Segmento {
  const a = raices[i];
  return { a, b: punto(a.x + 105 * Math.cos(angulo), a.y + 105 * Math.sin(angulo)) };
}

export function contactoCircular(b: Bola, x: number, y: number, r: number): Contacto | null {
  const dx = b.x - x, dy = b.y - y;
  const d = Math.hypot(dx, dy);
  const profundidad = b.r + r - d;
  if (profundidad < 0) return null;
  if (d > 1e-8) return { nx: dx / d, ny: dy / d, profundidad, x, y };
  const velocidad = Math.hypot(b.vx, b.vy);
  return { nx: velocidad ? -b.vx / velocidad : 0, ny: velocidad ? -b.vy / velocidad : -1, profundidad, x, y };
}

export function contactoSegmento(b: Bola, s: Segmento, r = 0): Contacto | null {
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-10) return contactoCircular(b, s.a.x, s.a.y, r);
  const t = clamp(((b.x - s.a.x) * dx + (b.y - s.a.y) * dy) / l2, 0, 1);
  const c = contactoCircular(b, s.a.x + t * dx, s.a.y + t * dy, r);
  if (c && c.profundidad >= b.r + r - 1e-8) {
    const signo = b.vx * dy - b.vy * dx > 0 ? -1 : 1;
    const l = Math.sqrt(l2);
    c.nx = signo * dy / l;
    c.ny = -signo * dx / l;
  }
  return c;
}

export function resolver(b: Bola, c: Contacto, restitucion: number, ux = 0, uy = 0) {
  b.x += c.nx * (c.profundidad + .01);
  b.y += c.ny * (c.profundidad + .01);
  const normal = (b.vx - ux) * c.nx + (b.vy - uy) * c.ny;
  if (normal < 0) {
    b.vx -= (1 + restitucion) * normal * c.nx;
    b.vy -= (1 + restitucion) * normal * c.ny;
  }
}

export function limitar(b: Bola) {
  const v = Math.hypot(b.vx, b.vy);
  if (v > 24) {
    b.vx *= 24 / v;
    b.vy *= 24 / v;
  }
}
