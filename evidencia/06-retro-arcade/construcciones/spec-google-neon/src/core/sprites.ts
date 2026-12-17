export type AcrobataPose = 'idle' | 'rise' | 'fall';

// Matrices originales 16x16 exactas para Lumen (cian) y Vesper (oro)
// Leyenda: '.' transparente, 'H' casco/pelo, 'S' piel/visor, 'B' traje, 'A' acento/bufanda, 'D' sombra/botas
export const ACROBATA_SPRITES: Record<AcrobataPose, readonly string[]> = {
  idle: [
    '.....HHHHHH.....',
    '....HHHHHHHH....',
    '....HHSSSSHH....',
    '....HHSSSSHH....',
    '.....HHHHHH.....',
    '....AAAAAAAA....',
    '...AABBBBBBA....',
    '..BB.BBBBBB.BB..',
    '..SS.BBBBBB.SS..',
    '.....BBBBBB.....',
    '.....BAAAAB.....',
    '.....BB..BB.....',
    '.....BB..BB.....',
    '....BBB..BBB....',
    '....DDD..DDD....',
    '....DDD..DDD....'
  ],
  rise: [
    '..SS.HHHHHH.SS..',
    '..BBHHHHHHHHBB..',
    '...BHHSSSSHHB...',
    '....HHSSSSHH....',
    '.....HHHHHH.....',
    '....AAAAAAAA....',
    '....BBBBBBBB....',
    '.....BBBBBB.....',
    '.....BBBBBB.....',
    '.....BAAAAB.....',
    '....BBBBBBBB....',
    '....BB....BB....',
    '...BB......BB...',
    '...DD......DD...',
    '..DDD......DDD..',
    '................'
  ],
  fall: [
    '................',
    '.....HHHHHH.....',
    '....HHHHHHHH....',
    '....HHSSSSHH....',
    '..AAHHSSSSHHAA..',
    '.AA..HHHHHH..AA.',
    '....BBBBBBBB....',
    '...BBBBBBBBBB...',
    '..SS.BBBBBB.SS..',
    '.....BAAAAB.....',
    '....BBBBBBBB....',
    '...BBB....BBB...',
    '...DD......DD...',
    '..DDD......DDD..',
    '................',
    '................'
  ]
};

export interface AcrobataPalette {
  H: string;
  S: string;
  B: string;
  A: string;
  D: string;
}

export const LUMEN_PALETTE: AcrobataPalette = {
  H: '#e0f2fe',
  S: '#fef3c7',
  B: '#38bdf8',
  A: '#f59e0b',
  D: '#0284c7'
};

export const VESPER_PALETTE: AcrobataPalette = {
  H: '#fef08a',
  S: '#ffffff',
  B: '#fb7185',
  A: '#22d3ee',
  D: '#be123c'
};

export function drawAcrobata16x16(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pose: AcrobataPose,
  palette: AcrobataPalette
): void {
  const rows = ACROBATA_SPRITES[pose];
  const left = Math.round(cx - 8);
  const top = Math.round(cy - 8);
  for (let r = 0; r < 16; r++) {
    const row = rows[r];
    if (!row) continue;
    for (let c = 0; c < 16; c++) {
      const ch = row[c];
      if (!ch || ch === '.') continue;
      const color = palette[ch as keyof AcrobataPalette];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(left + c, top + r, 1, 1);
    }
  }
}

export type BrumaPose = 'glide' | 'lookLeft' | 'lookRight' | 'retrieve' | 'shrug';

export function drawBrumaOwl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pose: BrumaPose,
  tick: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const wingFlap = pose === 'glide' ? Math.sin(tick * 0.35) * 8 : pose === 'shrug' ? -8 : 0;

  // Alas de cobre articuladas
  ctx.fillStyle = '#b45309';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.5;

  // Ala izquierda
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.lineTo(-34, pose === 'shrug' ? -18 : -10 + wingFlap);
  ctx.lineTo(-26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ala derecha
  ctx.beginPath();
  ctx.moveTo(18, -4);
  ctx.lineTo(34, pose === 'shrug' ? -18 : -10 + wingFlap);
  ctx.lineTo(26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cuerpo de laton brunido
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.ellipse(0, 2, 20, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.stroke();

  // Placa pectoral relojera
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.ellipse(0, 8, 12, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-2, 4, 4, 8);

  // Cabeza giratoria
  const headShift = pose === 'lookLeft' ? -5 : pose === 'lookRight' ? 5 : 0;
  ctx.save();
  ctx.translate(headShift, -16);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.stroke();

  // Penachos mecanicos
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(-16, -20);
  ctx.lineTo(-5, -13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -10);
  ctx.lineTo(16, -20);
  ctx.lineTo(5, -13);
  ctx.closePath();
  ctx.fill();

  // Lentes esmeralda
  ctx.fillStyle = '#064e3b';
  ctx.beginPath();
  ctx.arc(-6, -1, 5.5, 0, Math.PI * 2);
  ctx.arc(6, -1, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10b981';
  const pupilShift = pose === 'lookLeft' ? -2 : pose === 'lookRight' ? 2 : 0;
  ctx.beginPath();
  ctx.arc(-6 + pupilShift, -1, 3, 0, Math.PI * 2);
  ctx.arc(6 + pupilShift, -1, 3, 0, Math.PI * 2);
  ctx.fill();

  // Pico de bronce
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-4, 7);
  ctx.lineTo(4, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Si sostiene captura (retrieve), dibuja un automata capturado
  if (pose === 'retrieve') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, -34, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-3, -44, 6, 4);
  }

  ctx.restore();
}

export function drawClockworkDuck(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vx: number,
  estado: 'volando' | 'cayendo' | 'huyendo' | 'fuera',
  tick: number,
  golden = false
): void {
  if (estado === 'fuera') return;
  ctx.save();
  ctx.translate(cx, cy);
  if (estado === 'cayendo') {
    ctx.rotate((tick * 0.35) % (Math.PI * 2));
  } else if (vx < 0) {
    ctx.scale(-1, 1);
  }

  const flap = Math.sin(tick * 0.45) * 7;

  // Llave de cuerda dorsal
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -10);
  ctx.lineTo(-2, -16);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-5, -16, 3, 0, Math.PI * 2);
  ctx.arc(1, -16, 3, 0, Math.PI * 2);
  ctx.stroke();

  // Cuerpo metalico (44x34 aprox centrado en 0,0)
  ctx.fillStyle = golden ? '#facc15' : '#ea580c';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-2, 2, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cabeza de cobre
  ctx.fillStyle = golden ? '#fde047' : '#0ea5e9';
  ctx.beginPath();
  ctx.arc(13, -4, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pico
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(19, -5);
  ctx.lineTo(26, -2);
  ctx.lineTo(19, 1);
  ctx.closePath();
  ctx.fill();

  // Ojo luminoso
  ctx.fillStyle = estado === 'cayendo' ? '#fb7185' : '#ffffff';
  ctx.beginPath();
  ctx.arc(15, -6, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Ala articulada
  ctx.fillStyle = golden ? '#fef08a' : '#fdba74';
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-2, -14 + flap);
  ctx.lineTo(8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawCrtScanlines(ctx: CanvasRenderingContext2D, reducirMovimiento: boolean): void {
  if (reducirMovimiento) return;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let y = 0; y < 600; y += 4) {
    ctx.fillRect(0, y, 800, 1);
  }
  ctx.restore();
}

export function drawHudBar(
  ctx: CanvasRenderingContext2D,
  leftText: string,
  centerText: string,
  rightText: string
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(11, 16, 32, 0.88)';
  ctx.fillRect(0, 0, 800, 42);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.lineTo(800, 42);
  ctx.stroke();

  ctx.font = 'bold 16px "Courier New", ui-monospace, monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(leftText, 16, 21);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.fillText(centerText, 400, 21);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(rightText, 784, 21);
  ctx.restore();
}

export function drawCenterBanner(
  ctx: CanvasRenderingContext2D,
  title: string,
  subtitle: string,
  accent = '#22d3ee'
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 11, 18, 0.84)';
  ctx.fillRect(170, 225, 460, 140);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(170, 225, 460, 140);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 30px "Courier New", ui-monospace, monospace';
  ctx.fillText(title, 400, 276);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px "Courier New", ui-monospace, monospace';
  ctx.fillText(subtitle, 400, 324);
  ctx.restore();
}
