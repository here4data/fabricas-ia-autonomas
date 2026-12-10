import type { Estado } from '../engine/runner';
import { dibujarBrote, dibujarFondoInvernadero, dibujarObstaculo } from './sprites';
import { FUENTES, TEMA, WORLD_W } from './theme';

function ajustarFuente(
  ctx: CanvasRenderingContext2D,
  texto: string,
  familia: string,
  peso: string,
  tamInicial: number,
  tamMin: number,
  anchoMax: number
): number {
  let tam = tamInicial;
  while (tam > tamMin) {
    ctx.font = `${peso} ${tam}px ${familia}`;
    if (ctx.measureText(texto).width <= anchoMax) {
      break;
    }
    tam -= 1;
  }
  return tam;
}

function dibujarEtiquetaFase(
  ctx: CanvasRenderingContext2D,
  anchoCss: number,
  altoCss: number,
  estado: Estado
): void {
  if (estado.fase === 'jugando') {
    return;
  }

  const esMovil = anchoCss <= 480;
  const maxAnchoTexto = Math.max(120, anchoCss - 44);
  const cx = anchoCss / 2;
  const cy = altoCss / 2;

  let titulo = '';
  let subtitulo = '';
  let colorTitulo: string = TEMA.textoPrincipal;

  if (estado.fase === 'inicio') {
    titulo = 'Pulsa espacio o toca para correr';
  } else if (estado.fase === 'pausa') {
    titulo = 'Pausa';
  } else {
    titulo = 'Sin conexión';
    subtitulo = `Puntaje ${estado.puntaje}`;
    colorTitulo = TEMA.peligro;
  }

  const tamTitulo = ajustarFuente(
    ctx,
    titulo,
    FUENTES.titulo,
    '700',
    esMovil ? 15 : 22,
    12,
    maxAnchoTexto
  );
  ctx.font = `700 ${tamTitulo}px ${FUENTES.titulo}`;
  const anchoTitulo = ctx.measureText(titulo).width;

  let anchoSub = 0;
  const tamSub = esMovil ? 13 : 16;
  if (subtitulo) {
    ctx.font = `600 ${tamSub}px ${FUENTES.ui}`;
    anchoSub = ctx.measureText(subtitulo).width;
  }

  const anchoCaja = Math.min(
    anchoCss - 16,
    Math.max(anchoTitulo, anchoSub) + (esMovil ? 28 : 44)
  );
  const altoCaja = subtitulo ? (esMovil ? 54 : 74) : esMovil ? 38 : 52;
  const cajaX = cx - anchoCaja / 2;
  const cajaY = cy - altoCaja / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(255, 253, 247, 0.94)';
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cajaX, cajaY, anchoCaja, altoCaja, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorTitulo;
  ctx.font = `700 ${tamTitulo}px ${FUENTES.titulo}`;
  ctx.fillText(titulo, cx, subtitulo ? cy - (esMovil ? 10 : 13) : cy, anchoCaja - 16);

  if (subtitulo) {
    ctx.fillStyle = TEMA.textoPrincipal;
    ctx.font = `600 ${tamSub}px ${FUENTES.ui}`;
    ctx.fillText(subtitulo, cx, cy + (esMovil ? 12 : 16), anchoCaja - 16);
  }
  ctx.restore();
}

export function dibujarEscena(
  canvas: HTMLCanvasElement,
  estado: Estado
): void {
  const rect = canvas.getBoundingClientRect();
  const anchoCss = Math.max(1, rect.width || canvas.clientWidth || 390);
  const altoCss = Math.max(1, rect.height || canvas.clientHeight || anchoCss / 3);
  const dpr = Math.max(1, window.devicePixelRatio || 1);

  const anchoFisico = Math.round(anchoCss * dpr);
  const altoFisico = Math.round(altoCss * dpr);

  if (canvas.width !== anchoFisico || canvas.height !== altoFisico) {
    canvas.width = anchoFisico;
    canvas.height = altoFisico;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const escalaMundo = anchoFisico / WORLD_W;
  ctx.setTransform(escalaMundo, 0, 0, escalaMundo, 0, 0);

  dibujarFondoInvernadero(ctx, estado.distancia);

  for (const obstaculo of estado.obstaculos) {
    dibujarObstaculo(ctx, obstaculo, estado.t);
  }

  dibujarBrote(
    ctx,
    estado.y,
    estado.agachado,
    estado.distancia,
    estado.fase === 'fin'
  );

  // Capa de etiqueta en coordenadas CSS (nítida y con medida exacta en px)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dibujarEtiquetaFase(ctx, anchoCss, altoCss, estado);
}
