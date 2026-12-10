import type { Estado } from '../engine/runner';

const LADO = 1080;

function texto(c: CanvasRenderingContext2D, valor: string, y: number, tamano: number, fuente: string): void {
  c.font = `${tamano}px ${fuente}`;
  const ancho = c.measureText(valor).width;
  if (ancho > 800) c.font = `${Math.floor(tamano * 800 / ancho)}px ${fuente}`;
  c.fillText(valor, LADO / 2, y, 800);
}

function gota(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y - r * 2);
  c.bezierCurveTo(x + r * 2, y, x + r, y + r, x, y + r);
  c.bezierCurveTo(x - r, y + r, x - r * 2, y, x, y - r * 2);
  c.fill();
}

export async function descargarTarjeta(estado: Estado): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LADO;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('No se pudo dibujar la tarjeta.');

  const cielo = c.createLinearGradient(0, 0, 0, LADO);
  cielo.addColorStop(0, '#DDEFE6');
  cielo.addColorStop(1, '#F4EFE3');
  c.fillStyle = cielo;
  c.fillRect(0, 0, LADO, LADO);
  c.strokeStyle = '#9CC5B4';
  c.lineWidth = 5;
  for (let x = 0; x <= LADO; x += 180) c.strokeRect(x, 0, 180, LADO);
  c.fillStyle = '#FFFDF7';
  c.strokeStyle = '#C8693B';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(80, 294);
  c.lineTo(540, 80);
  c.lineTo(1000, 294);
  c.lineTo(1000, 998);
  c.lineTo(80, 998);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#9CC5B4';
  gota(c, 540, 191, 24);
  gota(c, 199, 875, 15);
  gota(c, 881, 875, 15);

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#24352B';
  texto(c, 'Sin Conexión', 324, 86, 'Georgia, serif');
  c.fillStyle = '#2F7D4F';
  texto(c, `Puntaje ${estado.puntaje}`, 499, 98, 'Georgia, serif');
  c.fillStyle = '#24352B';
  texto(c, `Récord ${estado.record}`, 644, 54, 'system-ui, sans-serif');
  texto(c, `Semilla ${estado.semilla}`, 741, 42, 'system-ui, sans-serif');
  c.fillStyle = '#5E6F62';
  texto(c, 'Cada salto deja una hoja.', 875, 43, 'Georgia, serif');

  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo generar el PNG.'));
    }, 'image/png');
  });
  const url = URL.createObjectURL(png);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `sin-conexion-${estado.puntaje}.png`;
  document.body.append(enlace);
  try {
    enlace.click();
  } finally {
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
