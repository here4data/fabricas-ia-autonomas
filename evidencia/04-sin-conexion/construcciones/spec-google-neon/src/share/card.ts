import { FUENTES, TEMA } from '../render/theme';

export interface DatosTarjeta {
  puntaje: number;
  record: number;
  semilla: number;
}

const FRASE_FABRICA = 'Mientras vuelve la red, el invernadero sigue creciendo.';

function ajustarFuente(
  ctx: CanvasRenderingContext2D,
  texto: string,
  estilo: string,
  familia: string,
  tamInicial: number,
  anchoMax: number,
): void {
  let tam = tamInicial;
  while (tam > 16) {
    ctx.font = `${estilo} ${tam}px ${familia}`;
    if (ctx.measureText(texto).width <= anchoMax) {
      return;
    }
    tam -= 2;
  }
  ctx.font = `${estilo} ${tam}px ${familia}`;
}

function dibujarIlustracionBrote(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Ventanal de invernadero de fondo
  const grad = ctx.createLinearGradient(0, -135, 0, 120);
  grad.addColorStop(0, TEMA.cieloArriba);
  grad.addColorStop(1, TEMA.cieloAbajo);
  ctx.fillStyle = grad;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-240, -135, 480, 255, 24);
  ctx.fill();
  ctx.stroke();

  // Arcos de vidrio interiores
  ctx.strokeStyle = TEMA.vidrio;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-80, -135);
  ctx.lineTo(-80, 120);
  ctx.moveTo(80, -135);
  ctx.lineTo(80, 120);
  ctx.moveTo(-240, -35);
  ctx.lineTo(240, -35);
  ctx.stroke();

  // Suelo del bancal
  ctx.fillStyle = '#E8DEC8';
  ctx.fillRect(-237, 74, 474, 43);
  ctx.fillStyle = TEMA.vidrioBorde;
  ctx.fillRect(-237, 74, 474, 6);

  // Brote grande en el centro
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = TEMA.acentoPrimario;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.lineTo(-40, -56);
  ctx.stroke();

  ctx.fillStyle = TEMA.acentoPrimario;
  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, -40);
  ctx.quadraticCurveTo(-88, -96, -106, -60);
  ctx.quadraticCurveTo(-80, -28, -40, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = TEMA.hoja;
  ctx.beginPath();
  ctx.moveTo(-40, -46);
  ctx.quadraticCurveTo(8, -100, 24, -64);
  ctx.quadraticCurveTo(-2, -32, -40, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Maceta de Brote
  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.beginPath();
  ctx.moveTo(-78, 8);
  ctx.lineTo(-2, 8);
  ctx.lineTo(-12, 74);
  ctx.lineTo(-68, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.fillRect(-84, -10, 88, 18);
  ctx.strokeRect(-84, -10, 88, 18);

  // Ojos y sonrisa de Brote
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.beginPath();
  ctx.arc(-50, 32, 5.5, 0, Math.PI * 2);
  ctx.arc(-28, 32, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-39, 40, 8.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Abejorro decorativo a la derecha
  ctx.fillStyle = TEMA.superficie;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(112, -52, 18, 11, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(134, -52, 16, 10, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = TEMA.polen;
  ctx.strokeStyle = TEMA.textoPrincipal;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(122, -32, 34, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.fillRect(108, -56, 9, 48);
  ctx.fillRect(126, -56, 9, 48);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(122, -32, 34, 20, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.beginPath();
  ctx.arc(98, -36, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function generarTarjetaCanvas(datos: DatosTarjeta): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Fondo crema papel
  ctx.fillStyle = TEMA.fondoPagina;
  ctx.fillRect(0, 0, 1080, 1080);

  // Marco exterior de invernadero
  ctx.strokeStyle = TEMA.vidrio;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(36, 36, 1008, 1008, 36);
  ctx.stroke();

  // Tarjeta interior crema clara
  ctx.fillStyle = TEMA.superficie;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(72, 72, 936, 936, 28);
  ctx.fill();
  ctx.stroke();

  const anchoMaxTexto = 820;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Título principal
  const titulo = 'Sin Conexión';
  ajustarFuente(ctx, titulo, '700', FUENTES.titulo, 74, anchoMaxTexto);
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.fillText(titulo, 540, 166);

  // Ilustración temática central
  dibujarIlustracionBrote(ctx, 540, 382);

  // Bloque de puntaje y récord
  const textoPuntaje = `Puntaje ${datos.puntaje}`;
  ajustarFuente(ctx, textoPuntaje, '700', FUENTES.interfaz, 64, anchoMaxTexto);
  ctx.fillStyle = TEMA.acentoPrimario;
  ctx.fillText(textoPuntaje, 540, 616);

  const textoRecord = `Récord ${datos.record}`;
  ajustarFuente(ctx, textoRecord, '600', FUENTES.interfaz, 44, anchoMaxTexto);
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.fillText(textoRecord, 540, 704);

  const textoSemilla = `Semilla ${datos.semilla}`;
  ajustarFuente(ctx, textoSemilla, '500', FUENTES.interfaz, 32, anchoMaxTexto);
  ctx.fillStyle = TEMA.textoSecundario;
  ctx.fillText(textoSemilla, 540, 774);

  // Separador botánico
  ctx.strokeStyle = TEMA.vidrio;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(220, 836);
  ctx.lineTo(860, 836);
  ctx.stroke();

  // Frase propia de la fábrica
  ajustarFuente(ctx, FRASE_FABRICA, 'italic 400', FUENTES.titulo, 30, anchoMaxTexto);
  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.fillText(FRASE_FABRICA, 540, 912);

  return canvas;
}

export function descargarTarjetaPuntaje(datos: DatosTarjeta): void {
  const canvas = generarTarjetaCanvas(datos);
  const dataUrl = canvas.toDataURL('image/png');
  const nombreArchivo = `sin-conexion-${datos.puntaje}.png`;

  // Conversión síncrona de dataURL a Blob para mantener el gesto de usuario activo
  const base64 = dataUrl.split(',')[1] ?? '';
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    bytes[i] = binario.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'image/png' });
  const blobUrl = URL.createObjectURL(blob);

  const enlace = document.createElement('a');
  enlace.href = blobUrl;
  enlace.download = nombreArchivo;
  enlace.style.display = 'none';
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 1500);
}
