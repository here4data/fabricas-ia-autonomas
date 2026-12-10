import { dibujarFaro } from '../render/costa.ts';

export function compartirPuntaje(puntaje: number, record: number, semilla: number): void {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear la tarjeta de puntaje.');

  const cielo = ctx.createLinearGradient(0, 0, 0, 1080);
  cielo.addColorStop(0, '#26334a');
  cielo.addColorStop(1, '#101823');
  ctx.fillStyle = cielo;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = '#527375';
  ctx.lineWidth = 2;
  ctx.strokeRect(45, 45, 990, 990);
  ctx.fillStyle = '#8de8cf';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('ESTACIÓN COSTERA  /  BITÁCORA', 94, 135, 892);
  ctx.fillRect(94, 171, 892, 2);

  ctx.fillStyle = '#f6eddb';
  ctx.font = 'bold 100px system-ui, sans-serif';
  ctx.fillText('Sin Conexión', 91, 330, 892);
  ctx.fillStyle = '#ffae87';
  ctx.font = 'bold 80px system-ui, sans-serif';
  ctx.fillText(`Puntaje ${puntaje}`, 94, 493, 892);
  ctx.fillStyle = '#f6eddb';
  ctx.font = '40px monospace';
  ctx.fillText(`Récord ${record}`, 96, 588, 892);
  ctx.fillText(`Semilla ${semilla}`, 96, 661, 892);

  ctx.fillStyle = '#36515c';
  ctx.beginPath();
  ctx.moveTo(500, 833);
  ctx.lineTo(766, 789);
  ctx.lineTo(869, 819);
  ctx.lineTo(986, 833);
  ctx.fill();
  ctx.save();
  ctx.translate(815, 827);
  ctx.scale(1.05, 1.05);
  dibujarFaro(ctx, 0, 0);
  ctx.restore();
  ctx.fillStyle = '#527375';
  ctx.fillRect(94, 843, 892, 2);
  ctx.fillStyle = '#8de8cf';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('Aunque caiga la señal, la luz sigue.', 94, 935, 892);

  const enlace = document.createElement('a');
  enlace.download = `sin-conexion-${puntaje}.png`;
  enlace.href = canvas.toDataURL('image/png');
  enlace.click();
}
