import type { Estado } from '../engine/runner';

// Vista lógica en unidades del mundo: 1200 x 400 (3:1). El suelo está en SUELO_Y.
export const VISTA_W = 1200;
export const VISTA_H = 400;
const SUELO_Y = 340;

export const PALETA = {
  cielo: '#0B1020',
  cieloBajo: '#1B2A55',
  estrella: '#8FA3D9',
  suelo: '#1E2A4A',
  linea: '#4C64A8',
  enchufe: '#FFD23F',
  enchufeSombra: '#C9A100',
  roca: '#FF4D6D',
  rocaOscura: '#A82843',
  estatica: '#7AE7C7',
  texto: '#E6ECFF',
};

function ajustar(ctx: CanvasRenderingContext2D, texto: string, maxAncho: number, px: number, peso = '700'): void {
  let t = px;
  ctx.font = `${peso} ${t}px system-ui, sans-serif`;
  while (ctx.measureText(texto).width > maxAncho && t > 6) {
    t -= 1;
    ctx.font = `${peso} ${t}px system-ui, sans-serif`;
  }
}

function texto(ctx: CanvasRenderingContext2D, s: string, cx: number, cy: number, px: number, color: string): void {
  ajustar(ctx, s, VISTA_W * 0.9, px);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, cx, cy);
}

function personaje(ctx: CanvasRenderingContext2D, e: Estado, anim: number): void {
  // Caja de colisión: x 80..124, alto 60 (30 agachado). Se dibuja 2 u más pequeño por lado.
  const h = e.agachado ? 30 : 60;
  const x = 82, w = 40;
  const base = SUELO_Y - e.y;
  const top = base - h + 2;
  // patas (alternan si corre en el suelo)
  const fase = e.fase === 'jugando' && e.y === 0 ? Math.sin(anim * 0.02) : 0;
  ctx.fillStyle = PALETA.enchufeSombra;
  if (!e.agachado) {
    ctx.fillRect(x + 8, base - 14, 8, 12 + (fase > 0 ? -4 * fase : 0));
    ctx.fillRect(x + 24, base - 14, 8, 12 + (fase < 0 ? 4 * fase : 0));
  }
  // cuerpo (enchufe)
  ctx.fillStyle = PALETA.enchufe;
  const cuerpoTop = e.agachado ? top + 6 : top + 12;
  ctx.beginPath();
  ctx.roundRect(x, cuerpoTop, w, base - 2 - cuerpoTop - (e.agachado ? 0 : 10), 8);
  ctx.fill();
  // clavijas
  ctx.fillStyle = PALETA.enchufeSombra;
  ctx.fillRect(x + 8, top, 6, 12);
  ctx.fillRect(x + 26, top, 6, 12);
  // ojo
  ctx.fillStyle = PALETA.cielo;
  ctx.fillRect(x + 24, cuerpoTop + 6, 7, 7);
}

function obstaculos(ctx: CanvasRenderingContext2D, e: Estado, anim: number): void {
  for (const o of e.obstaculos) {
    const x = o.x + 2, w = o.ancho - 4;
    const base = SUELO_Y - o.base;
    const y = base - o.alto + 2, h = o.alto - 4;
    if (o.tipo === 'suelo') {
      ctx.fillStyle = PALETA.roca;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = PALETA.rocaOscura;
      for (let i = 8; i < h; i += 12) ctx.fillRect(x, y + i, w, 3);
    } else {
      const tremor = Math.floor(anim / 90) % 2 === 0 ? 0 : 2;
      ctx.fillStyle = PALETA.estatica;
      for (let i = 0; i < 4; i++) {
        const bw = w / 4;
        const ay = y + ((i + tremor) % 2) * 3;
        ctx.fillRect(x + i * bw, ay, bw - 2, h - 3);
      }
    }
  }
}

/** Dibuja el estado completo. `anim` es un reloj de animación (ms) que no afecta al juego. */
export function dibujar(ctx: CanvasRenderingContext2D, e: Estado, anchoPx: number, altoPx: number, anim: number): void {
  const k = anchoPx / VISTA_W;
  ctx.setTransform(k, 0, 0, altoPx / VISTA_H, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, SUELO_Y);
  g.addColorStop(0, PALETA.cielo);
  g.addColorStop(1, PALETA.cieloBajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VISTA_W, VISTA_H);
  // estrellas deterministas con paralaje
  ctx.fillStyle = PALETA.estrella;
  for (let i = 0; i < 40; i++) {
    const px = (((i * 211) % 1300) - e.distancia * 0.05 * (1 + (i % 3))) % 1300;
    const x = px < 0 ? px + 1300 : px;
    ctx.fillRect(x - 50, 20 + ((i * 97) % 220), 2 + (i % 2), 2 + (i % 2));
  }
  // suelo
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, SUELO_Y, VISTA_W, VISTA_H - SUELO_Y);
  ctx.fillStyle = PALETA.linea;
  ctx.fillRect(0, SUELO_Y, VISTA_W, 3);
  for (let i = 0; i < 30; i++) {
    const x = (((i * 60) - e.distancia) % 1800 + 1800) % 1800 - 100;
    ctx.fillRect(x, SUELO_Y + 20 + (i % 3) * 14, 24, 3);
  }
  obstaculos(ctx, e, anim);
  personaje(ctx, e, anim);

  if (e.fase === 'inicio') {
    texto(ctx, 'Pulsa espacio o toca para correr', VISTA_W / 2, 150, 44, PALETA.texto);
  } else if (e.fase === 'pausa') {
    texto(ctx, 'Pausa', VISTA_W / 2, 150, 64, PALETA.texto);
  } else if (e.fase === 'fin') {
    ctx.fillStyle = 'rgba(11,16,32,0.6)';
    ctx.fillRect(0, 0, VISTA_W, VISTA_H);
    texto(ctx, 'Sin conexión', VISTA_W / 2, 130, 72, PALETA.roca);
    texto(ctx, `Puntaje ${e.puntaje}`, VISTA_W / 2, 210, 48, PALETA.texto);
  }
}
