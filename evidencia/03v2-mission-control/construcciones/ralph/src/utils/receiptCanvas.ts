import type { FactoryReplay } from '../types/replay';

const SIZE = 1080;
const MARGIN = 60;

function drawText(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string,
  weight = 'normal', mono = false, maxW = SIZE - 2 * MARGIN,
) {
  const family = mono ? 'monospace' : 'sans-serif';
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 8) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function renderReceipt(replays: FactoryReplay[], single: FactoryReplay | null): { canvas: HTMLCanvasElement; filename: string } {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, SIZE - 60, SIZE - 60);
  ctx.textAlign = 'left';
  drawText(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, 120, 48, '#38BDF8', 'bold');
  const prd = (single ?? replays[0]).prd;
  drawText(ctx, prd.nombre, MARGIN, 190, 40, '#E2E8F0');
  if (single) {
    const r = single.resultado;
    drawText(ctx, single.factory.nombre, MARGIN, 290, 64, '#E2E8F0', 'bold');
    drawText(ctx, `${single.factory.cliente} · ${single.factory.modelo}`, MARGIN, 350, 34, '#94A3B8', 'normal', true);
    drawText(ctx, `${String(r.minutos)} min`, MARGIN, 480, 56, '#E2E8F0', 'bold', true);
    drawText(ctx, `${String(r.tokens)} tokens`, MARGIN, 560, 56, '#E2E8F0', 'bold', true);
    drawText(ctx, r.usd === null ? 'sin precio' : `USD ${r.usd.toFixed(2)}`, MARGIN, 640, 56, '#E2E8F0', 'bold', true);
    drawText(ctx, `Curva ${r.curva.join(' → ')}`, MARGIN, 740, 40, '#A78BFA', 'normal', true);
    drawText(ctx, r.aceptada ? 'Aceptada' : 'No aceptada', MARGIN, 880, 72, r.aceptada ? '#10B981' : '#F43F5E', 'bold');
    return { canvas, filename: `factory-replay-${single.prd.id}-${single.factory.id}.png` };
  }
  const n = Math.max(1, replays.length);
  const step = Math.min(90, Math.floor(700 / n));
  replays.forEach((r, i) => {
    const y = 290 + i * step;
    drawText(ctx, r.factory.nombre, MARGIN, y, 36, '#E2E8F0', 'normal', false, 600);
    drawText(ctx, `${String(r.resultado.minutos)} min`, 700, y, 36, '#A78BFA', 'bold', true, 320);
  });
  return { canvas, filename: `factory-replay-${prd.id}-todas.png` };
}

export function downloadReceipt(replays: FactoryReplay[], single: FactoryReplay | null) {
  const { canvas, filename } = renderReceipt(replays, single);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
