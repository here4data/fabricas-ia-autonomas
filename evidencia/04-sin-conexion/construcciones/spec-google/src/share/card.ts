import { FUENTES, TEMA } from '../render/theme';

export interface DatosTarjeta {
  puntaje: number;
  record: number;
  semilla: number;
}

const FRASE_FABRICA = 'Mientras vuelve la red, el invernadero sigue creciendo.';

function dibujarTextoAjustado(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  maxAncho: number,
  tamInicial: number,
  peso: string,
  familia: string
): void {
  let tam = tamInicial;
  while (tam > 20) {
    ctx.font = `${peso} ${tam}px ${familia}`;
    if (ctx.measureText(texto).width <= maxAncho) {
      break;
    }
    tam -= 2;
  }
  ctx.fillText(texto, x, y, maxAncho);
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

  // Marco exterior de vidrio de invernadero
  ctx.fillStyle = TEMA.superficie;
  ctx.strokeStyle = TEMA.vidrioBorde;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(64, 64, 952, 952, 28);
  ctx.fill();
  ctx.stroke();

  // Franja superior suave
  const cielo = ctx.createLinearGradient(0, 96, 0, 420);
  cielo.addColorStop(0, TEMA.cieloSuperior);
  cielo.addColorStop(1, TEMA.superficie);
  ctx.fillStyle = cielo;
  ctx.beginPath();
  ctx.roundRect(88, 88, 904, 340, 18);
  ctx.fill();

  // Ilustración de Brote en grande
  const bx = 540;
  const by = 365;
  ctx.fillStyle = TEMA.acentoSecundario;
  ctx.beginPath();
  ctx.moveTo(bx - 56, by - 88);
  ctx.lineTo(bx + 56, by - 88);
  ctx.lineTo(bx + 42, by);
  ctx.lineTo(bx - 42, by);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TEMA.terracotaClaro;
  ctx.fillRect(bx - 64, by - 104, 128, 22);

  ctx.fillStyle = TEMA.textoPrincipal;
  ctx.beginPath();
  ctx.arc(bx - 18, by - 52, 6, 0, Math.PI * 2);
  ctx.arc(bx + 18, by - 52, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = TEMA.helecho;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(bx, by - 104);
  ctx.lineTo(bx, by - 156);
  ctx.stroke();

  ctx.fillStyle = TEMA.acentoPrimario;
  ctx.beginPath();
  ctx.moveTo(bx, by - 146);
  ctx.quadraticCurveTo(bx - 68, by - 196, bx - 74, by - 146);
  ctx.quadraticCurveTo(bx - 38, by - 116, bx, by - 146);
  ctx.fill();

  ctx.fillStyle = TEMA.hoja;
  ctx.beginPath();
  ctx.moveTo(bx, by - 152);
  ctx.quadraticCurveTo(bx + 68, by - 202, bx + 74, by - 152);
  ctx.quadraticCurveTo(bx + 38, by - 122, bx, by - 152);
  ctx.fill();

  // Textos obligatorios dibujados con fillText
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = TEMA.textoPrincipal;
  dibujarTextoAjustado(ctx, 'Sin Conexión', 540, 492, 840, 68, '700', FUENTES.titulo);

  ctx.fillStyle = TEMA.acentoPrimario;
  dibujarTextoAjustado(
    ctx,
    `Puntaje ${datos.puntaje}`,
    540,
    608,
    840,
    78,
    '700',
    FUENTES.ui
  );

  ctx.fillStyle = TEMA.textoPrincipal;
  dibujarTextoAjustado(
    ctx,
    `Récord ${datos.record}`,
    540,
    706,
    840,
    46,
    '600',
    FUENTES.ui
  );

  ctx.fillStyle = TEMA.textoSecundario;
  dibujarTextoAjustado(
    ctx,
    `Semilla ${datos.semilla}`,
    540,
    780,
    840,
    34,
    '500',
    FUENTES.ui
  );

  // Línea separadora terracota
  ctx.strokeStyle = TEMA.acentoSecundario;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(240, 845);
  ctx.lineTo(840, 845);
  ctx.stroke();

  ctx.fillStyle = TEMA.textoPrincipal;
  dibujarTextoAjustado(ctx, FRASE_FABRICA, 540, 912, 840, 32, '400', FUENTES.titulo);

  return canvas;
}

export function descargarTarjetaPuntaje(datos: DatosTarjeta): void {
  const canvas = generarTarjetaCanvas(datos);
  const nombreArchivo = `sin-conexion-${datos.puntaje}.png`;
  const dataUrl = canvas.toDataURL('image/png');

  const partes = dataUrl.split(',');
  const binario = atob(partes[1] ?? '');
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) {
    bytes[i] = binario.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'image/png' });
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
