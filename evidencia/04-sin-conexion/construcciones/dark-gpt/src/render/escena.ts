import { HORIZONTE, JUGADOR, type Estado } from '../engine/runner';
import { color, disco, nacar, obstaculo, poligono, rect } from './arte';

const ancho = HORIZONTE;
const alto = ancho / 3;
const suelo = 290;

function fondo(c: CanvasRenderingContext2D, distancia: number) {
  const cielo = c.createLinearGradient(0, 0, 0, suelo);
  cielo.addColorStop(0, color.noche);
  cielo.addColorStop(0.7, color.profundo);
  cielo.addColorStop(1, color.mar);
  c.fillStyle = cielo;
  c.fillRect(0, 0, ancho, alto);

  for (let i = 0; i < 47; i++) {
    const x = ((i * 197 + 19 - distancia * 0.01) % ancho + ancho) % ancho;
    const y = 17 + (i * 71) % 147;
    disco(c, x, y, i % 11 === 0 ? 1.8 : 0.8, i % 3 === 0 ? '#859CBB' : '#466779');
  }

  const halo = c.createRadialGradient(870, 103, 34, 870, 103, 127);
  halo.addColorStop(0, '#AAA7EE40');
  halo.addColorStop(1, '#AAA7EE00');
  disco(c, 870, 103, 127, halo);
  c.strokeStyle = '#B9B8F453';
  c.lineWidth = 1;
  for (const radio of [55, 66, 83]) {
    c.beginPath();
    c.arc(870, 103, radio, 0, 2 * Math.PI);
    c.stroke();
  }
  disco(c, 870, 103, 45, color.luna);
  c.save();
  c.beginPath();
  c.arc(870, 103, 45, 0, 2 * Math.PI);
  c.clip();
  for (let i = 0; i < 6; i++) rect(c, '#8D91CB', 818, 108 + i * 7, 104, 2 + i * 0.5);
  c.restore();

  for (let i = -1; i < 5; i++) {
    const x = i * 320 - (distancia * 0.1) % 320;
    poligono(c, '#1A3649', x, 228, x + 49, 217, x + 106, 175, x + 151, 185,
      x + 185, 163, x + 237, 191, x + 284, 195, x + 327, 228);
    poligono(c, '#244B5D', x + 6, 230, x + 91, 208, x + 123, 212, x + 192, 197, x + 264, 208, x + 326, 230);
  }

  rect(c, '#183243', 0, 226, ancho, 66);
  for (let i = 0; i < 40; i++) {
    const x = ((i * 157 - distancia * 0.27) % ancho + ancho) % ancho;
    const y = 230 + i * 13 % 56;
    rect(c, i % 8 === 0 ? '#548C91' : '#2A5061', x, y, 10 + i * 83 % 71, 1 + i % 2);
  }
  rect(c, '#426274', 0, 225, ancho, 1);
}

function rompeolas(c: CanvasRenderingContext2D, distancia: number) {
  rect(c, color.noche, 0, suelo, ancho, alto - suelo);
  rect(c, '#1B3948', 0, suelo + 6, ancho, 36);
  rect(c, '#528F88', 0, suelo, ancho, 2);

  const anchoBloque = 118;
  for (let i = -1; i < 11; i++) {
    const x = i * anchoBloque - distancia % anchoBloque;
    poligono(c, '#224656', x, suelo + 8, x + 106, suelo + 8,
      x + 115, suelo + 28, x + 13, suelo + 28);
    rect(c, '#0B1928', x + 13, suelo + 32, 102, 3);
    rect(c, '#3F706F', x + 20, suelo + 13, 12, 2);
    rect(c, '#3F706F', x + 36, suelo + 13, 4, 2);
  }
  rect(c, '#234655', 0, suelo + 44, ancho, 1);
}

function escena(c: CanvasRenderingContext2D, e: Estado) {
  fondo(c, e.distancia);
  rompeolas(c, e.distancia);
  for (const o of e.obstaculos) obstaculo(c, o, suelo);

  c.fillStyle = '#0B1322A0';
  c.beginPath();
  c.ellipse(JUGADOR.x + 23, suelo + 3, 23 - Math.min(13, e.y / 10), 3, 0, 0, 2 * Math.PI);
  c.fill();
  nacar(c, JUGADOR.x, suelo - e.y, e.agachado, e.y === 0 ? e.distancia / 7 : 0);
}

export function conectarLienzo(canvas: HTMLCanvasElement, estado: Estado) {
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('El lienzo del juego necesita Canvas 2D.');
  const c = contexto;
  let actual = estado;

  function dibujar(e: Estado) {
    actual = e;
    const caja = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(caja.width * dpr);
    const h = Math.round(caja.height * dpr);
    if (w === 0 || h === 0) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    c.setTransform(w / ancho, 0, 0, h / alto, 0, 0);
    escena(c, actual);
  }

  const redibujar = () => dibujar(actual);
  const observador = new ResizeObserver(redibujar);
  observador.observe(canvas);
  window.addEventListener('resize', redibujar);
  let pantalla: MediaQueryList;
  function observarDensidad() {
    pantalla?.removeEventListener('change', observarDensidad);
    pantalla = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    pantalla.addEventListener('change', observarDensidad);
    redibujar();
  }
  observarDensidad();

  return {
    dibujar,
    desconectar() {
      observador.disconnect();
      window.removeEventListener('resize', redibujar);
      pantalla.removeEventListener('change', observarDensidad);
    },
  };
}
