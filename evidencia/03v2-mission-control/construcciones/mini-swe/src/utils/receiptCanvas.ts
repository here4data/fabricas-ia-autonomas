import type { FactoryReplay } from '../types/replay';
import { fmtUsd } from './replayEngine';

const SIZE = 1080;
const MARGIN = 60;
const MAXW = SIZE - MARGIN * 2;

function newCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, SIZE - 60, SIZE - 60);
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx };
}

function text(
  ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number,
  color: string, maxW = MAXW, mono = false, align: CanvasTextAlign = 'left',
) {
  let px = size;
  const family = mono ? 'monospace' : 'sans-serif';
  ctx.font = `${mono ? '' : 'bold '}${px}px ${family}`;
  while (ctx.measureText(s).width > maxW && px > 6) {
    px -= 1;
    ctx.font = `${mono ? '' : 'bold '}${px}px ${family}`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

export function renderFactoryReceipt(r: FactoryReplay): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas();
  const res = r.resultado;
  text(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, 120, 48, '#38BDF8');
  text(ctx, r.prd.nombre, MARGIN, 200, 40, '#E2E8F0');
  text(ctx, r.factory.nombre, MARGIN, 300, 64, '#F59E0B');
  text(ctx, `${r.factory.cliente} · ${r.factory.modelo}`, MARGIN, 360, 34, '#94A3B8', MAXW, true);
  text(ctx, `${String(res.minutos)} min`, MARGIN, 480, 56, '#E2E8F0', MAXW, true);
  text(ctx, `${String(res.tokens)} tokens`, MARGIN, 560, 56, '#E2E8F0', MAXW, true);
  text(ctx, res.usd === null ? fmtUsd(null) : `USD ${fmtUsd(res.usd)}`, MARGIN, 640, 56, '#E2E8F0', MAXW, true);
  text(ctx, `Curva ${res.curva.join(' → ')}`, MARGIN, 720, 44, '#22D3EE', MAXW, true);
  text(ctx, res.aceptada ? 'Aceptada' : 'No aceptada', MARGIN, 860, 72, res.aceptada ? '#10B981' : '#F43F5E');
  return canvas;
}

export function renderAllReceipt(prdNombre: string, rs: FactoryReplay[]): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas();
  text(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, 120, 48, '#38BDF8');
  text(ctx, prdNombre, MARGIN, 190, 36, '#E2E8F0');
  const top = 270;
  const step = Math.min(84, (SIZE - 100 - top) / Math.max(1, rs.length));
  const size = Math.max(10, Math.min(40, Math.floor(step * 0.55)));
  rs.forEach((r, i) => {
    const y = top + i * step + size;
    text(ctx, r.factory.nombre, MARGIN, y, size, '#E2E8F0', 640);
    text(ctx, `${String(r.resultado.minutos)} min`, SIZE - MARGIN, y, size, '#F59E0B', 280, true, 'right');
  });
  return canvas;
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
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
