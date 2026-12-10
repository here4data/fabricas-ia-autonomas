import type { Estado, Obstaculo } from '../engine/runner.ts';

const ANCHO = 1100;
const ALTO = ANCHO / 3;
const SUELO = 312;

const tinta = '#101823';
const menta = '#8de8cf';
const coral = '#ffae87';

function poligono(ctx: CanvasRenderingContext2D, color: string, ...puntos: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(puntos[0], puntos[1]);
  for (let i = 2; i < puntos.length; i += 2) ctx.lineTo(puntos[i], puntos[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function rect(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circulo(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, radio: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radio, 0, Math.PI * 2);
  ctx.fill();
}

export function dibujarFaro(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  poligono(ctx, '#315059', -25, 0, -16, -100, 16, -100, 25, 0);
  poligono(ctx, '#4d6971', -25, 0, -16, -100, 0, -100, 0, 0);
  rect(ctx, tinta, -23, -105, 46, 8);
  rect(ctx, coral, -17, -126, 34, 20);
  rect(ctx, '#ffe2b7', -11, -124, 9, 15);
  rect(ctx, tinta, 6, -126, 3, 21);
  poligono(ctx, tinta, -24, -127, 0, -144, 24, -127);
  rect(ctx, menta, -3, -75, 6, 12);
  rect(ctx, tinta, -5, -23, 10, 23);
  ctx.restore();
}

function paisaje(ctx: CanvasRenderingContext2D, distancia: number) {
  const cielo = ctx.createLinearGradient(0, 0, 0, SUELO);
  cielo.addColorStop(0, '#131c32');
  cielo.addColorStop(0.65, '#384257');
  cielo.addColorStop(1, '#a27070');
  rect(ctx, cielo, 0, 0, ANCHO, ALTO);

  for (let i = 0; i < 53; i++) {
    const x = (19 + i * 173) % ANCHO;
    const y = 12 + (i * 43) % 161;
    rect(ctx, i % 7 === 0 ? '#c2d5da' : '#6a7891', x, y, i % 7 === 0 ? 2 : 1, 1);
  }
  circulo(ctx, '#b38888', 805, 81, 32);
  circulo(ctx, '#f4c5a5', 805, 81, 27);
  rect(ctx, '#b38888', 784, 92, 48, 2);
  rect(ctx, '#b38888', 794, 100, 29, 1);

  rect(ctx, '#223947', 0, 234, ANCHO, SUELO - 234);
  for (let i = 0; i < 29; i++) {
    const x = ((i * 119 - distancia * 0.13) % 1150 + 1150) % 1150 - 50;
    rect(ctx, i % 4 === 0 ? '#58727a' : '#3a535f', x, 239 + (i * 11) % 67, 8 + (i * 13) % 42, 1);
  }

  const costa = distancia * 0.075 % 550;
  for (let x = -costa - 550; x < ANCHO; x += 550) {
    poligono(ctx, '#293346', x, 235, x + 50, 222, x + 112, 221, x + 174, 193,
      x + 210, 206, x + 263, 205, x + 338, 228, x + 390, 219, x + 475, 215, x + 550, 235);
  }
  const islote = 1000 - distancia * 0.18 % 1400;
  for (const x of [islote, islote + 1400]) {
    poligono(ctx, '#665d6b', x, 148, x - 325, 182, x - 325, 164);
    poligono(ctx, '#354752', x - 107, 267, x - 58, 252, x - 34, 271,
      x + 18, 272, x + 48, 282, x + 111, 287, x + 69, 301, x - 141, 301);
    dibujarFaro(ctx, x, 263);
  }

  rect(ctx, '#152630', 0, SUELO, ANCHO, ALTO - SUELO);
  rect(ctx, '#88a99e', 0, SUELO, ANCHO, 1);
  rect(ctx, '#334e54', 0, SUELO + 3, ANCHO, 8);
  rect(ctx, '#284049', 0, SUELO + 34, ANCHO, 1);
  for (let x = -(distancia % 96); x < ANCHO; x += 96) {
    rect(ctx, '#4d6868', x, SUELO + 15, 35, 2);
    rect(ctx, '#20353c', x + 43, SUELO + 37, 3, 13);
  }
}

function personaje(ctx: CanvasRenderingContext2D, e: Estado) {
  const h = e.agachado ? 30 : 60;
  const fase = e.y === 0 && !e.agachado ? Math.floor(e.distancia / 9) % 2 : 0;
  ctx.save();
  ctx.translate(80, SUELO - e.y);
  rect(ctx, '#234a53', 1, -h + 12, 9, h - 20);
  rect(ctx, coral, 3, -h + 15, 5, h - 25);
  poligono(ctx, menta, 9, -h + 8, 15, -h + 2, 35, -h + 2, 43, -h + 9,
    43, -9, 35, -5, 14, -5, 9, -10);
  rect(ctx, tinta, 16, -h + 9, 25, 10);
  rect(ctx, '#e3ffe9', 29, -h + 11, 8, 4);
  if (!e.agachado) {
    rect(ctx, '#4b9990', 13, -32, 24, 19);
    rect(ctx, '#326970', 15, -31, 8, 16);
    rect(ctx, coral, 27, -29, 7, 4);
  }
  rect(ctx, '#59a294', 9 + fase * 5, -7, 12, 7 - fase * 3);
  rect(ctx, '#aeeedc', 29 - fase * 5, -7, 12, 4 + fase * 3);
  ctx.restore();
}

function obstaculo(ctx: CanvasRenderingContext2D, o: Obstaculo, distancia: number) {
  ctx.save();
  ctx.translate(o.x, SUELO - o.base);
  if (o.tipo === 'suelo') {
    const w = o.ancho;
    const h = o.alto;
    poligono(ctx, coral, 0, 0, 0, -h + 9, 9, -h, w - 7, -h, w, -h + 7, w, 0);
    rect(ctx, '#6c4a4b', 3, -h + 12, w - 6, h - 16);
    rect(ctx, '#b97469', 5, -h + 15, w - 10, 4);
    rect(ctx, '#ffe3bd', 10, -h + 4, w - 19, 3);
    poligono(ctx, coral, 6, -9, 12, -16, 20, -16, 14, -9);
    if (w >= 43) poligono(ctx, coral, 23, -9, 29, -16, 37, -16, 31, -9);
  } else {
    rect(ctx, '#91bdc0', 0, -24, 16, 3);
    rect(ctx, '#91bdc0', 30, -24, 16, 3);
    rect(ctx, '#91bdc0', 7, -21, 2, 6);
    rect(ctx, '#91bdc0', 37, -21, 2, 6);
    poligono(ctx, coral, 1, -16, 45, -16, 39, -5, 30, 0, 16, 0, 7, -5);
    rect(ctx, tinta, 9, -12, 18, 6);
    rect(ctx, Math.floor(distancia / 65) % 2 ? menta : '#ffe3bd', 12, -11, 5, 3);
  }
  ctx.restore();
}

export function prepararLienzo(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo iniciar el lienzo 2D.');

  return function dibujar(e: Estado) {
    const css = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const ancho = Math.round(css.width * dpr);
    const alto = Math.round(css.height * dpr);
    if (canvas.width !== ancho) canvas.width = ancho;
    if (canvas.height !== alto) canvas.height = alto;
    canvas.dataset.fase = e.fase;
    canvas.dataset.puntaje = String(e.puntaje);
    if (!ancho || !alto) return;

    ctx.setTransform(ancho / ANCHO, 0, 0, alto / ALTO, 0, 0);
    paisaje(ctx, e.distancia);
    for (const o of e.obstaculos) obstaculo(ctx, o, e.distancia);
    personaje(ctx, e);
  };
}
