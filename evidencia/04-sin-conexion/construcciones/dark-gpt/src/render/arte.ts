import { JUGADOR, type Obstaculo } from '../engine/runner';

export const color = {
  noche: '#0B1322',
  profundo: '#12283A',
  mar: '#1C4153',
  espuma: '#86F1D2',
  luna: '#B9B8F4',
  coral: '#FFA88B',
  crema: '#F6F1DF',
};

type Pincel = CanvasRenderingContext2D;

export function poligono(c: Pincel, tinta: string, ...puntos: number[]) {
  c.fillStyle = tinta;
  c.beginPath();
  c.moveTo(puntos[0], puntos[1]);
  for (let i = 2; i < puntos.length; i += 2) c.lineTo(puntos[i], puntos[i + 1]);
  c.closePath();
  c.fill();
}

export function disco(c: Pincel, x: number, y: number, radio: number, tinta: string | CanvasGradient) {
  c.fillStyle = tinta;
  c.beginPath();
  c.arc(x, y, radio, 0, 2 * Math.PI);
  c.fill();
}

export function rect(c: Pincel, tinta: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = tinta;
  c.fillRect(x, y, w, h);
}

export function nacar(c: Pincel, x: number, pies: number, agachado = false, zancada = 0) {
  c.save();
  c.translate(x, pies);
  if (agachado) c.scale(1, JUGADOR.altoAgachado / JUGADOR.alto);
  const paso = Math.sin(zancada);
  rect(c, color.mar, 11, -22, 21, 17);
  rect(c, color.luna, 12 - 5 * paso, -10, 7, 10 - 4 * Math.max(0, paso));
  rect(c, color.espuma, 24 + 5 * paso, -10, 8, 10 - 4 * Math.max(0, -paso));
  rect(c, color.coral, 6, -33, 5, 15);
  rect(c, color.luna, 19, -57, 2, 9);
  disco(c, 20, -57, 3, color.coral);
  poligono(c, color.crema, 8, -49, 32, -49, 43, -40, 43, -24, 35, -18, 8, -18, 3, -27, 3, -41);
  poligono(c, color.profundo, 18, -42, 33, -42, 42, -36, 42, -27, 18, -27);
  rect(c, color.espuma, 31, -39, 5, 8);
  rect(c, color.luna, 9, -38, 4, 12);
  c.restore();
}

export function obstaculo(c: Pincel, o: Obstaculo, suelo: number) {
  const { ancho: w, alto: h } = o;
  c.save();
  c.translate(o.x, suelo - o.base - h);
  if (o.tipo === 'suelo') {
    poligono(c, color.coral, 0, h, 0, 12, 8, 0, w - 9, 0, w, 9, w, h);
    poligono(c, '#C67672', 7, h, 7, 16, w - 9, 3, w, 11, w, h);
    poligono(c, '#7C4F60', w - 10, h, w - 9, 16, w, 10, w, h);
    rect(c, color.crema, 7, 3, w - 16, 3);
    rect(c, color.crema, 10, h - 11, 6, 3);
  } else {
    rect(c, color.luna, 0, 8, w, 4);
    poligono(c, color.luna, 6, 8, 13, 0, w - 13, 0, w - 6, 8, w - 10, 18, 10, 18);
    rect(c, color.profundo, 13, 6, w - 26, 6);
    rect(c, color.espuma, 19, 7, w - 38, 4);
    poligono(c, color.coral, w / 2 - 4, 19, w / 2 + 4, 19, w / 2, 24);
  }
  c.restore();
}
