export function texto(c: CanvasRenderingContext2D, valor: string, x: number, y: number, size = 18, color = '#fff2cb', alineado: CanvasTextAlign = 'left') {
  c.font = `bold ${size}px monospace`;
  c.fillStyle = color;
  c.textAlign = alineado;
  c.textBaseline = 'middle';
  c.fillText(valor, x, y);
}

export function disco(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

export function trazo(c: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, ancho: number, color: string) {
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(bx, by);
  c.lineWidth = ancho;
  c.strokeStyle = color;
  c.stroke();
}

export function forma(c: CanvasRenderingContext2D, puntos: readonly (readonly [number, number])[], color: string) {
  c.beginPath();
  for (const [x, y] of puntos) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

export function banda(c: CanvasRenderingContext2D, titulo: string, datos: string, color = '#ffd166') {
  c.fillStyle = '#0c1523';
  c.fillRect(0, 0, 800, 62);
  texto(c, titulo, 24, 30, 22, color);
  texto(c, datos, 776, 30, 18, '#fff2cb', 'right');
  trazo(c, 24, 60, 776, 60, 1, '#52617a');
}

export function cartel(c: CanvasRenderingContext2D, titulo: string, mensaje: string, y = 324) {
  c.fillStyle = '#0c1428f2';
  c.fillRect(144, y - 49, 512, 101);
  c.strokeStyle = '#ffd166';
  c.lineWidth = 2;
  c.strokeRect(144, y - 49, 512, 101);
  texto(c, titulo, 400, y - 12, 32, '#ffd166', 'center');
  texto(c, mensaje, 400, y + 23, Math.min(17, Math.floor(800 / mensaje.length)), '#fff2cb', 'center');
}
