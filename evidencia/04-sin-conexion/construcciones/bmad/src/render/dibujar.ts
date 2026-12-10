import type { Estado } from '../engine/runner';
import { ALTO_AGACHADO, ALTO_DE_PIE, JUGADOR_ANCHO, JUGADOR_X } from '../engine/runner';

export const PALETA = {
  cielo: '#0B1026',
  cieloBajo: '#1B2A5C',
  luna: '#E8ECF8',
  ciudad: '#141C42',
  suelo: '#25356E',
  linea: '#5EEAD4',
  chispa: '#FFC857',
  alerta: '#FF5D73',
  texto: '#E8ECF8',
};

const ANCHO_MUNDO = 1100;

export function textoAjustado(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  tam: number,
  maxAncho: number,
  peso = 'bold',
): void {
  let t = tam;
  ctx.font = `${peso} ${t}px system-ui, sans-serif`;
  while (t > 6 && ctx.measureText(texto).width > maxAncho) {
    t -= 1;
    ctx.font = `${peso} ${t}px system-ui, sans-serif`;
  }
  ctx.fillText(texto, x, y);
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

export function dibujar(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  e: Estado,
  tiempoMs: number,
): void {
  const s = W / ANCHO_MUNDO;
  const suelo = H * 0.8;
  const px = (x: number) => x * s;
  const py = (y: number) => suelo - y * s;

  const g = ctx.createLinearGradient(0, 0, 0, suelo);
  g.addColorStop(0, PALETA.cielo);
  g.addColorStop(1, PALETA.cieloBajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Luna y estrellas (paralaje con la distancia)
  ctx.fillStyle = PALETA.luna;
  ctx.beginPath();
  ctx.arc(W * 0.82, H * 0.2, H * 0.09, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 24; i++) {
    const sx = (((i * 97) % 211) / 211) * W - ((e.distancia * 0.02 * s) % W);
    const x = ((sx % W) + W) % W;
    const y = ((i * 53) % 37) / 37 * suelo * 0.7;
    rect(ctx, x, y, Math.max(1, 2 * s), Math.max(1, 2 * s), '#8FA0D8');
  }

  // Ciudad apagada
  const desp = (e.distancia * 0.2 * s) % (W / 2);
  for (let i = -1; i < 6; i++) {
    const bx = i * (W / 4) - desp;
    const bh = (0.18 + ((i + 7) % 3) * 0.07) * H;
    rect(ctx, bx, suelo - bh, W / 5, bh, PALETA.ciudad);
  }

  rect(ctx, 0, suelo, W, H - suelo, PALETA.suelo);
  rect(ctx, 0, suelo, W, Math.max(2, 2 * s), PALETA.linea);
  const marca = (e.distancia * s) % (60 * s);
  for (let x = -marca; x < W; x += 60 * s) rect(ctx, x, suelo + H * 0.08, 30 * s, Math.max(1, 2 * s), '#3B4E94');

  // Obstáculos (dibujo dentro de la caja de colisión)
  for (const o of e.obstaculos) {
    const x = px(o.x);
    const w = o.ancho * s;
    const h = o.alto * s;
    const y = py(o.base) - h;
    if (o.tipo === 'suelo') {
      rect(ctx, x, y, w, h, '#3A2E5C');
      rect(ctx, x, y, w, Math.max(2, 4 * s), PALETA.alerta);
      rect(ctx, x + w * 0.45, y - 0 , Math.max(1, 3 * s), h, '#0B1026');
    } else {
      ctx.fillStyle = '#3A2E5C';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETA.alerta;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.max(2, 5 * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Chispa, un robotito-router con antena
  const h = (e.agachado ? ALTO_AGACHADO : ALTO_DE_PIE) * s;
  const w = JUGADOR_ANCHO * s;
  const x = px(JUGADOR_X);
  const y = py(e.y) - h;
  const paso = e.y > 0 ? 0 : Math.floor(tiempoMs / 90) % 2;
  rect(ctx, x + w * 0.1, y + h * 0.15, w * 0.8, h * 0.6, PALETA.chispa);
  rect(ctx, x + w * 0.5, y + h * 0.35, w * 0.3, h * 0.15, PALETA.cielo);
  rect(ctx, x + w * 0.55, y + h * 0.38, w * 0.1, h * 0.09, PALETA.linea);
  if (!e.agachado) {
    rect(ctx, x + w * 0.3, y, Math.max(2, 3 * s), h * 0.15, PALETA.linea);
    rect(ctx, x + w * 0.2, y + h * 0.75, w * 0.22, h * 0.25 - (paso ? 3 * s : 0), PALETA.luna);
    rect(ctx, x + w * 0.58, y + h * 0.75, w * 0.22, h * 0.25 - (paso ? 0 : 3 * s), PALETA.luna);
  } else {
    rect(ctx, x + w * 0.2, y + h * 0.75, w * 0.6, h * 0.25, PALETA.luna);
  }

  // Marcador
  ctx.fillStyle = PALETA.texto;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  textoAjustado(ctx, `Puntaje ${e.puntaje}  ·  Récord ${Math.max(e.record, e.fase === 'fin' ? e.puntaje : 0)}`, W - 10, 8, Math.max(10, 16 * s * 1.4), W * 0.6);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = W / 2;
  const cy = H * 0.42;
  const mensaje = (t: string, t2?: string) => {
    ctx.fillStyle = 'rgba(11,16,38,0.72)';
    ctx.fillRect(W * 0.1, H * 0.12, W * 0.8, H * 0.62);
    ctx.fillStyle = PALETA.chispa;
    textoAjustado(ctx, t, cx, t2 ? cy - H * 0.1 : cy, Math.max(12, H * 0.14), W * 0.74);
    if (t2) {
      ctx.fillStyle = PALETA.texto;
      textoAjustado(ctx, t2, cx, cy + H * 0.14, Math.max(10, H * 0.09), W * 0.74, 'normal');
    }
  };
  if (e.fase === 'inicio') mensaje('Pulsa espacio o toca para correr');
  else if (e.fase === 'pausa') mensaje('Pausa');
  else if (e.fase === 'fin') mensaje('Sin conexión', `Puntaje ${e.puntaje}`);
}
