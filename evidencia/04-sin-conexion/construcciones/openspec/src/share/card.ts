const FRASE = 'Sin internet, igual corrí más lejos.';

function ajustar(ctx: CanvasRenderingContext2D, texto: string, maxAncho: number, tam: number, peso: string): void {
  let t = tam;
  do {
    ctx.font = `${peso} ${t}px system-ui, sans-serif`;
    t -= 2;
  } while (ctx.measureText(texto).width > maxAncho && t > 10);
}

export function crearTarjeta(puntaje: number, record: number, semilla: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1080;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createLinearGradient(0, 0, 0, 1080);
  g.addColorStop(0, '#0B1020');
  g.addColorStop(1, '#1B2347');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#1E2A4A';
  ctx.fillRect(0, 900, 1080, 180);
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(480, 780, 120, 120); // Ping
  ctx.fillStyle = '#EF476F';
  ctx.fillRect(530, 740, 20, 40);
  ctx.fillStyle = '#0B1020';
  ctx.fillRect(550, 820, 36, 26);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineas: [string, number, number, string, string][] = [
    ['Sin Conexión', 150, 130, 'bold', '#E8ECFF'],
    [`Puntaje ${puntaje}`, 260, 200, 'bold', '#FFD166'],
    [`Récord ${record}`, 420, 90, 'normal', '#06D6A0'],
    [`Semilla ${semilla}`, 530, 70, 'normal', '#8E7DFF'],
    [FRASE, 640, 50, 'italic', '#E8ECFF'],
  ];
  for (const [txt, y, tam, peso, color] of lineas) {
    ajustar(ctx, txt, 960, tam, peso);
    ctx.fillStyle = color;
    ctx.fillText(txt, 540, y);
  }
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
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
