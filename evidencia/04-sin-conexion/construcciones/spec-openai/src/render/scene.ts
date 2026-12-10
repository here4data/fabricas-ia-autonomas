import { alturaJugador, HORIZONTE, JUGADOR_ANCHO, JUGADOR_X, type Estado, type Obstaculo } from '../engine/runner';

const SUELO = 300;
const ALTO = HORIZONTE / 3;
const tinta = '#24352B';

function linea(c: CanvasRenderingContext2D, color: string, ancho: number, puntos: [number, number][]): void {
  c.strokeStyle = color;
  c.lineWidth = ancho;
  c.beginPath();
  for (const [x, y] of puntos) c.lineTo(x, y);
  c.stroke();
}

function ovalo(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function hoja(c: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number,
  grosor: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + dx * .2 - dy * grosor, y + dy * .2 + dx * grosor, x + dx, y + dy);
  c.quadraticCurveTo(x + dx * .65 + dy * grosor, y + dy * .65 - dx * grosor, x, y);
  c.fill();
}

function planta(c: CanvasRenderingContext2D, x: number, y: number, escala: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(escala, escala);
  linea(c, color, 3, [[0, 0], [1, -60]]);
  hoja(c, 0, -21, -32, -25, .48, color);
  hoja(c, 0, -36, 31, -24, .45, color);
  hoja(c, 1, -53, -15, -28, .48, color);
  c.restore();
}

function fondo(c: CanvasRenderingContext2D, distancia: number): void {
  const cielo = c.createLinearGradient(0, 0, 0, SUELO);
  cielo.addColorStop(0, '#DDEFE6');
  cielo.addColorStop(1, '#F4EFE3');
  c.fillStyle = cielo;
  c.fillRect(0, 0, HORIZONTE, SUELO);
  ovalo(c, 881, 66, 42, 42, '#FFFDF7');

  const panel = distancia * .12 % 180;
  for (let x = -180 - panel; x < HORIZONTE; x += 180) {
    c.fillStyle = 'rgba(255, 253, 247, 0.42)';
    c.beginPath();
    c.moveTo(x + 24, 111);
    c.lineTo(x + 118, 111);
    c.lineTo(x + 32, 235);
    c.lineTo(x, 235);
    c.closePath();
    c.fill();
    linea(c, '#9CC5B4', 4, [[x + 94, 0], [x, 99], [x, 284]]);
    linea(c, '#9CC5B4', 2, [[x, 225], [x + 180, 225]]);
  }
  linea(c, '#9CC5B4', 5, [[0, 99], [HORIZONTE, 99]]);
  linea(c, '#5E8F7C', 1, [[0, 103], [HORIZONTE, 103]]);
  linea(c, '#9CC5B4', 2, [[0, 122], [HORIZONTE, 122]]);

  const bancal = distancia * .23 % 256;
  for (let x = -256 - bancal; x < HORIZONTE; x += 256) {
    planta(c, x + 24, 271, .87, '#BFD8C2');
    planta(c, x + 68, 274, .52, '#9CC5B4');
    planta(c, x + 119, 271, .76, '#BFD8C2');
    planta(c, x + 159, 273, .57, '#BFD8C2');
    c.fillStyle = '#9CC5B4';
    c.beginPath();
    c.roundRect(x, 269, 189, 14, 5);
    c.fill();
    c.fillRect(x + 13, 283, 6, 17);
    c.fillRect(x + 171, 283, 6, 17);
  }
  c.fillStyle = '#F4EFE3';
  c.fillRect(0, SUELO, HORIZONTE, ALTO - SUELO);
  c.fillStyle = 'rgba(200, 105, 59, 0.12)';
  c.fillRect(0, SUELO, HORIZONTE, 24);
  linea(c, '#B8432F', 2, [[0, SUELO], [HORIZONTE, SUELO]]);
  linea(c, '#C8693B', 1, [[0, SUELO + 24], [HORIZONTE, SUELO + 24]]);
  for (let x = -(distancia % 96); x < HORIZONTE + 24; x += 96) {
    linea(c, 'rgba(200, 105, 59, 0.32)', 1.5, [[x, SUELO], [x - 22, SUELO + 24]]);
  }
}

function maceta(c: CanvasRenderingContext2D, x: number, y: number, ancho: number, alto: number): void {
  c.fillStyle = '#B8432F';
  c.beginPath();
  c.moveTo(x + 1, y + alto * .22);
  c.lineTo(x + ancho - 1, y + alto * .22);
  c.lineTo(x + ancho * .8, y + alto);
  c.lineTo(x + ancho * .2, y + alto);
  c.closePath();
  c.fill();
  c.fillStyle = '#C8693B';
  c.beginPath();
  c.roundRect(x, y, ancho, alto * .27, 2);
  c.fill();
  linea(c, '#F4EFE3', 1.4, [[x + ancho * .18, y + alto * .12], [x + ancho * .62, y + alto * .12]]);
}

function caja(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, dibujar: () => void): void {
  c.save();
  c.translate(x, SUELO - y - h);
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  dibujar();
  c.restore();
}

function brote(c: CanvasRenderingContext2D, e: Estado): void {
  const h = alturaJugador(e.agachado);
  caja(c, JUGADOR_X, e.y, JUGADOR_ANCHO, h, () => {
    const balanceo = Math.sin(e.distancia / 20) * 2;
    if (e.agachado) {
      linea(c, '#2F7D4F', 3, [[21, 17], [12, 9], [20, 7]]);
      hoja(c, 12, 9, -11, 0, .6, '#2F7D4F');
      hoja(c, 16, 8, 24, -4, .45, '#2F7D4F');
    } else {
      linea(c, '#2F7D4F', 3.5, [[21, 34], [22, 18], [25 + balanceo, 11]]);
      hoja(c, 22, 24, -20, -14 + balanceo, .56, '#2F7D4F');
      hoja(c, 22, 19, 19, -17 + balanceo, .48, '#2F7D4F');
    }
    maceta(c, 2, h - (e.agachado ? 19 : 29), 40, e.agachado ? 17 : 26);
    ovalo(c, 20, h - 9, 2, 2, tinta);
    ovalo(c, 30, h - 9, 2, 2, tinta);
  });
}

function obstaculo(c: CanvasRenderingContext2D, o: Obstaculo, t: number): void {
  caja(c, o.x, o.base, o.ancho, o.alto, () => {
    if (o.tipo === 'aire') {
      const ala = 3 + 2 * Math.sin(t / 24);
      ovalo(c, 22, 6, 7, ala, '#FFFDF7');
      ovalo(c, 31, 5, 6, ala, '#FFFDF7');
      ovalo(c, 23, 15, 20, 9, '#E9C46A');
      ovalo(c, 20, 15, 3, 8.8, tinta);
      ovalo(c, 31, 15, 3, 8, tinta);
      ovalo(c, 10, 14, 1.5, 1.5, tinta);
    } else {
      maceta(c, 0, o.alto * .38, o.ancho, o.alto * .62);
      maceta(c, o.ancho * .12, 0, o.ancho * .76, o.alto * .48);
    }
  });
}

export function pintarEscena(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D, estado: Estado): void {
  c.setTransform(canvas.width / HORIZONTE, 0, 0, canvas.height / ALTO, 0, 0);
  fondo(c, estado.distancia);
  for (const o of estado.obstaculos) obstaculo(c, o, estado.t);
  brote(c, estado);
  canvas.dataset.fase = estado.fase;
  canvas.dataset.puntaje = String(estado.puntaje);
}
