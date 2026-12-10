import { PALETA } from '../render/dibujo';

const TAM = 1080;
const FRASE = 'Corrí hasta que se fue la señal';

function linea(ctx: CanvasRenderingContext2D, s: string, y: number, px: number, color: string): void {
  let t = px;
  ctx.font = `700 ${t}px system-ui, sans-serif`;
  while (ctx.measureText(s).width > TAM * 0.86 && t > 8) {
    t -= 2;
    ctx.font = `700 ${t}px system-ui, sans-serif`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, TAM / 2, y);
}

export function crearTarjeta(puntaje: number, record: number, semilla: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = TAM;
  c.height = TAM;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, TAM);
  g.addColorStop(0, PALETA.cielo);
  g.addColorStop(1, PALETA.cieloBajo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TAM, TAM);
  ctx.fillStyle = PALETA.suelo;
  ctx.fillRect(0, 860, TAM, TAM - 860);
  ctx.fillStyle = PALETA.linea;
  ctx.fillRect(0, 860, TAM, 6);
  // enchufe
  ctx.fillStyle = PALETA.enchufeSombra;
  ctx.fillRect(488, 700, 20, 50);
  ctx.fillRect(572, 700, 20, 50);
  ctx.fillStyle = PALETA.enchufe;
  ctx.beginPath();
  ctx.roundRect(460, 740, 160, 110, 24);
  ctx.fill();
  ctx.fillStyle = PALETA.cielo;
  ctx.fillRect(570, 765, 22, 22);

  linea(ctx, 'Sin Conexión', 160, 110, PALETA.roca);
  linea(ctx, `Puntaje ${puntaje}`, 340, 130, PALETA.texto);
  linea(ctx, `Récord ${record}`, 480, 80, PALETA.enchufe);
  linea(ctx, `Semilla ${semilla}`, 570, 56, PALETA.estrella);
  linea(ctx, FRASE, 660, 52, PALETA.estatica);
  return c;
}

export function descargarTarjeta(puntaje: number, record: number, semilla: number): void {
  const c = crearTarjeta(puntaje, record, semilla);
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sin-conexion-${puntaje}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, 'image/png');
}
