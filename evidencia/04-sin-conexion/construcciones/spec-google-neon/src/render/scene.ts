import type { Estado } from '../engine/runner';
import { dibujarBrote, dibujarFondoInvernadero, dibujarObstaculo } from './sprites';
import { FUENTES, MUNDO, TEMA } from './theme';

function ajustarTamanoFuente(
  ctx: CanvasRenderingContext2D,
  texto: string,
  familia: string,
  peso: string,
  tamInicial: number,
  anchoMax: number,
): number {
  let tam = tamInicial;
  while (tam > 10) {
    ctx.font = `${peso} ${tam}px ${familia}`;
    if (ctx.measureText(texto).width <= anchoMax) {
      return tam;
    }
    tam -= 1;
  }
  return tam;
}

function dibujarEtiquetaFase(
  ctx: CanvasRenderingContext2D,
  anchoCss: number,
  altoCss: number,
  estado: Estado,
): void {
  if (estado.fase === 'jugando') {
    return;
  }

  const margenHorizontal = 24;
  const maxTextoAncho = Math.max(120, anchoCss - margenHorizontal * 2 - 24);
  const compacto = anchoCss < 520;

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

  ctx.save();
  const tamTitulo = ajustarTamanoFuente(
    ctx,
    titulo,
    FUENTES.titulo,
    '700',
    compacto ? 17 : 26,
    maxTextoAncho,
  );
  ctx.font = `700 ${tamTitulo}px ${FUENTES.titulo}`;
  const anchoTitulo = ctx.measureText(titulo).width;

  let tamSub = compacto ? 13 : 17;
  let anchoSub = 0;
  if (subtitulo) {
    tamSub = ajustarTamanoFuente(
      ctx,
      subtitulo,
      FUENTES.interfaz,
      '600',
      tamSub,
      maxTextoAncho,
    );
    ctx.font = `600 ${tamSub}px ${FUENTES.interfaz}`;
    anchoSub = ctx.measureText(subtitulo).width;
  }

  const padX = compacto ? 16 : 26;
  const padY = compacto ? 10 : 14;
  const cajaW = Math.min(anchoCss - 16, Math.max(anchoTitulo, anchoSub) + padX * 2);
  const cajaH = subtitulo
    ? Math.min(altoCss - 14, tamTitulo + tamSub + padY * 2 + 8)
    : Math.min(altoCss - 14, tamTitulo + padY * 2);
  const cajaX = (anchoCss - cajaW) / 2;
  const cajaY = (altoCss - cajaH) / 2;

  // Sombra suave
  ctx.fillStyle = TEMA.sombraSuave;
  ctx.beginPath();
  ctx.roundRect(cajaX + 2, cajaY + 3, cajaW, cajaH, 12);
  ctx.fill();

  // Etiqueta de jardín
  ctx.fillStyle = TEMA.superficie;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cajaX, cajaY, cajaW, cajaH, 12);
  ctx.fill();
  ctx.stroke();

  // Textos centrados con fillText
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtitulo) {
    ctx.font = `700 ${tamTitulo}px ${FUENTES.titulo}`;
    ctx.fillStyle = colorTitulo;
    ctx.fillText(titulo, anchoCss / 2, cajaY + padY + tamTitulo * 0.5);

    ctx.font = `600 ${tamSub}px ${FUENTES.interfaz}`;
    ctx.fillStyle = TEMA.textoPrincipal;
    ctx.fillText(subtitulo, anchoCss / 2, cajaY + cajaH - padY - tamSub * 0.45);
  } else {
    ctx.font = `700 ${tamTitulo}px ${FUENTES.titulo}`;
    ctx.fillStyle = colorTitulo;
    ctx.fillText(titulo, anchoCss / 2, cajaY + cajaH / 2 + 1);
  }

  ctx.restore();
}

export function dibujarEscena(canvas: HTMLCanvasElement, estado: Estado): void {
  const rect = canvas.getBoundingClientRect();
  const anchoCss = rect.width > 0 ? rect.width : canvas.clientWidth || 900;
  const altoCss = rect.height > 0 ? rect.height : anchoCss / 3;
  const dpr = Math.max(1, window.devicePixelRatio || 1);

  const anchoFisico = Math.max(1, Math.round(anchoCss * dpr));
  const altoFisico = Math.max(1, Math.round(altoCss * dpr));

  if (canvas.width !== anchoFisico || canvas.height !== altoFisico) {
    canvas.width = anchoFisico;
    canvas.height = altoFisico;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dibujo del mundo en coordenadas "u" (1100 × 366.67)
  const escalaX = anchoFisico / MUNDO.ancho;
  const escalaY = altoFisico / MUNDO.alto;
  ctx.setTransform(escalaX, 0, 0, escalaY, 0, 0);

  dibujarFondoInvernadero(ctx, estado.distancia);

  for (const obstaculo of estado.obstaculos) {
    dibujarObstaculo(ctx, obstaculo, estado.t);
  }

  dibujarBrote(ctx, estado.y, estado.agachado, estado.distancia, estado.fase);

  // Cartel de fase en píxeles CSS (nítido y siempre dentro del lienzo)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dibujarEtiquetaFase(ctx, anchoCss, altoCss, estado);
}
