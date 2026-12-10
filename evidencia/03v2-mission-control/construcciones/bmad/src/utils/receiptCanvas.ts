import type { FactoryReplay } from '../types/replay';
import { formatUsd, sortFactories } from './replayEngine';

const SIZE = 1080;
const MARGIN = 60;
const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, bold = false) {
  let s = size;
  const maxW = SIZE - MARGIN * 2;
  const set = () => (ctx.font = `${bold ? 'bold ' : ''}${s}px ${FONT}`);
  set();
  while (s > 8 && ctx.measureText(text).width > maxW) {
    s -= 1;
    set();
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function base(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#0F1117';
  ctx.fillRect(30, 30, SIZE - 60, SIZE - 60);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, SIZE - 60, SIZE - 60);
  return { canvas, ctx };
}

export function filenameFor(prdId: string, factoryId: string | 'todas') {
  return `factory-replay-${prdId}-${factoryId}.png`;
}

export function drawFactoryReceipt(r: FactoryReplay): HTMLCanvasElement {
  const { canvas, ctx } = base();
  const x = MARGIN + 10;
  fitText(ctx, 'AI FACTORY MISSION CONTROL', x, 130, 44, '#38BDF8', true);
  fitText(ctx, r.prd.nombre, x, 210, 38, '#E2E8F0', true);
  fitText(ctx, r.factory.nombre, x, 290, 54, '#F59E0B', true);
  fitText(ctx, `${r.factory.cliente} · ${r.factory.modelo}`, x, 350, 32, '#94A3B8');
  const res = r.resultado;
  fitText(ctx, `${String(res.minutos)} min`, x, 480, 56, '#E2E8F0');
  fitText(ctx, `${res.tokens} tokens`, x, 570, 56, '#E2E8F0');
  fitText(ctx, res.usd === null ? formatUsd(null) : `USD ${formatUsd(res.usd)}`, x, 660, 56, '#E2E8F0');
  fitText(ctx, `Curva ${(res.curva ?? []).join(' → ')}`, x, 750, 44, '#22D3EE');
  fitText(ctx, res.aceptada ? 'Aceptada' : 'No aceptada', x, 900, 80, res.aceptada ? '#10B981' : '#F43F5E', true);
  return canvas;
}

export function drawAllReceipt(rs: FactoryReplay[]): HTMLCanvasElement {
  const { canvas, ctx } = base();
  const x = MARGIN + 10;
  fitText(ctx, 'AI FACTORY MISSION CONTROL', x, 130, 44, '#38BDF8', true);
  fitText(ctx, rs[0]?.prd.nombre ?? '', x, 210, 38, '#E2E8F0', true);
  const rows = sortFactories(rs);
  const step = Math.min(90, 740 / Math.max(1, rows.length));
  rows.forEach((r, i) => {
    fitText(ctx, `${r.factory.nombre}  ${String(r.resultado.minutos)} min`, x, 300 + i * step, 38, '#E2E8F0');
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
