import type { FactoryReplay } from '../types/replay';
import { formatCurve, formatUsd } from './replayEngine';

export type ReceiptSource =
  | { kind: 'fabrica'; replay: FactoryReplay }
  | { kind: 'todas'; replays: FactoryReplay[] };

const SIZE = 1080;
const MARGIN = 60;
const MAXW = SIZE - MARGIN * 2;

/** Dibuja texto que siempre cabe en `maxW`: reduce la fuente y, si hace falta, parte en líneas. Devuelve la y siguiente. */
function drawFit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = ''): number {
  let s = size;
  const font = (px: number) => `${weight} ${px}px ui-monospace, Menlo, Consolas, monospace`.trim();
  ctx.font = font(s);
  while (s > 10 && ctx.measureText(text).width > maxW) { s -= 2; ctx.font = font(s); }
  if (ctx.measureText(text).width <= maxW) {
    ctx.fillText(text, x, y);
    return y + s * 1.4;
  }
  // Partir por palabras y, si una palabra no cabe, por caracteres.
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch.trimStart(); } else cur += ch;
  }
  if (cur) lines.push(cur);
  let yy = y;
  for (const l of lines) { ctx.fillText(l, x, yy); yy += s * 1.3; }
  return yy + s * 0.1;
}

export function renderReceipt(src: ReceiptSource): { canvas: HTMLCanvasElement; filename: string } {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, SIZE - 40, SIZE - 40);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#38BDF8';
  let y = drawFit(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, 130, MAXW, 48, 'bold');

  if (src.kind === 'fabrica') {
    const r = src.replay;
    const res = r.resultado;
    ctx.fillStyle = '#E2E8F0';
    y = drawFit(ctx, r.prd.nombre, MARGIN, y + 30, MAXW, 40);
    y = drawFit(ctx, r.factory.nombre, MARGIN, y + 20, MAXW, 56, 'bold');
    ctx.fillStyle = '#94A3B8';
    y = drawFit(ctx, `${r.factory.cliente} · ${r.factory.modelo}`, MARGIN, y + 10, MAXW, 34);
    ctx.fillStyle = '#E2E8F0';
    y += 40;
    y = drawFit(ctx, `${String(res.minutos)} min`, MARGIN, y, MAXW, 52);
    y = drawFit(ctx, `${String(res.tokens)} tokens`, MARGIN, y + 10, MAXW, 52);
    y = drawFit(ctx, res.usd === null ? 'sin precio' : `USD ${formatUsd(res.usd)}`, MARGIN, y + 10, MAXW, 52);
    y = drawFit(ctx, `Curva ${formatCurve(res.curva)}`, MARGIN, y + 10, MAXW, 52);
    ctx.fillStyle = res.aceptada ? '#10B981' : '#F43F5E';
    drawFit(ctx, res.aceptada ? 'Aceptada' : 'No aceptada', MARGIN, y + 30, MAXW, 64, 'bold');
    return { canvas, filename: `factory-replay-${r.prd.id}-${r.factory.id}.png` };
  }

  const rs = src.replays;
  const prd = rs[0]?.prd ?? { id: '', nombre: '' };
  ctx.fillStyle = '#E2E8F0';
  y = drawFit(ctx, prd.nombre, MARGIN, y + 30, MAXW, 40);
  const step = Math.min(72, (SIZE - 60 - (y + 50)) / Math.max(1, rs.length));
  const fs = Math.max(10, Math.min(38, step * 0.55));
  let ry = y + 50;
  for (const r of rs) {
    ctx.fillStyle = '#E2E8F0';
    const label = `${r.factory.nombre}  ${String(r.resultado.minutos)} min`;
    drawFit(ctx, label, MARGIN, ry, MAXW, fs);
    ry += step;
  }
  return { canvas, filename: `factory-replay-${prd.id}-todas.png` };
}

export async function downloadReceipt(src: ReceiptSource): Promise<void> {
  const { canvas, filename } = renderReceipt(src);
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
