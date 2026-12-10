import type { Estado } from '../engine/runner';
import { color, disco, nacar, rect } from '../render/arte';

const lado = 1080;

export function descargarTarjeta({ puntaje, record, semilla }: Estado) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = lado;
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('La tarjeta necesita Canvas 2D.');
  const c = contexto;

  const fondo = c.createLinearGradient(0, 0, 0, lado);
  fondo.addColorStop(0, color.noche);
  fondo.addColorStop(1, color.profundo);
  c.fillStyle = fondo;
  c.fillRect(0, 0, lado, lado);
  c.strokeStyle = color.mar;
  c.lineWidth = 2;
  c.strokeRect(48, 48, 984, 984);

  function texto(tinta: string, fuente: string, cadena: string, x: number, y: number) {
    c.fillStyle = tinta;
    c.font = fuente;
    c.fillText(cadena, x, y, lado - x - 100);
  }

  disco(c, 119, 130, 9, color.espuma);
  texto(color.espuma, 'bold 26px monospace', 'ESTACIÓN NÁCAR / BITÁCORA', 148, 139);
  texto(color.crema, 'bold 100px system-ui, sans-serif', 'Sin Conexión', 100, 274);

  for (let i = 0; i < 18; i++) {
    disco(c, 118 + i * 97 % 835, 320 + i * 53 % 236, i % 5 === 0 ? 3 : 1.5, '#56758C');
  }
  disco(c, 789, 420, 108, '#1B3448');
  disco(c, 789, 420, 81, color.luna);
  rect(c, '#8D91CB', 713, 442, 152, 5);
  rect(c, '#8D91CB', 724, 464, 130, 5);
  rect(c, color.espuma, 100, 583, 880, 2);
  rect(c, color.mar, 100, 586, 880, 14);
  c.save();
  c.translate(349, 583);
  c.scale(3.9, 3.9);
  nacar(c, 0, 0, false, 1);
  c.restore();

  texto(color.espuma, 'bold 82px system-ui, sans-serif', `Puntaje ${puntaje}`, 100, 727);
  texto(color.crema, '36px monospace', `Récord ${record}`, 103, 804);
  texto(color.crema, '36px monospace', `Semilla ${semilla}`, 103, 862);
  texto(color.coral, '30px system-ui, sans-serif', 'La última luz sigue en marcha.', 103, 960);

  const enlace = document.createElement('a');
  enlace.download = `sin-conexion-${puntaje}.png`;
  enlace.href = canvas.toDataURL('image/png');
  enlace.click();
}
