import type { FactoryReplay } from '../types/replay';
import { formatUsd, orderReplays } from './replayEngine';

const SIZE = 1080;
const MARGIN = 60;
const MAXW = SIZE - 2 * MARGIN;

function fit(ctx: CanvasRenderingContext2D, text: string, size: number, weight = '', family = 'sans-serif') {
  let s = size;
  for (; s > 8; s -= 1) {
    ctx.font = `${weight} ${s}px ${family}`.trim();
    if (ctx.measureText(text).width <= MAXW) break;
  }
  ctx.font = `${weight} ${s}px ${family}`.trim();
}

function line(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, color: string, weight = '') {
  fit(ctx, text, size, weight);
  ctx.fillStyle = color;
  ctx.fillText(text, MARGIN, y);
}

export function receiptFileName(prdId: string, factoryId: string | 'todas'): string {
  return `factory-replay-${prdId}-${factoryId}.png`;
}

export function drawReceipt(canvas: HTMLCanvasElement, one: FactoryReplay | null, all: FactoryReplay[]) {
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, SIZE - 40, SIZE - 40);
  ctx.textBaseline = 'alphabetic';
  line(ctx, 'AI FACTORY MISSION CONTROL', 120, 48, '#38BDF8', 'bold');
  if (one) {
    const r = one.resultado;
    line(ctx, one.prd.nombre, 200, 40, '#E2E8F0');
    line(ctx, one.factory.nombre, 290, 56, '#E2E8F0', 'bold');
    line(ctx, `${one.factory.cliente} · ${one.factory.modelo}`, 350, 32, '#94A3B8');
    line(ctx, `${String(r.minutos)} min`, 480, 56, '#E2E8F0', 'bold');
    line(ctx, `${String(r.tokens)} tokens`, 570, 44, '#E2E8F0');
    line(ctx, r.usd === null ? 'sin precio' : `USD ${formatUsd(r.usd)}`, 650, 44, '#E2E8F0');
    line(ctx, `Curva ${(r.curva ?? []).join(' → ')}`, 730, 40, '#A78BFA');
    line(ctx, r.aceptada ? 'Aceptada' : 'No aceptada', 860, 64, r.aceptada ? '#10B981' : '#F43F5E', 'bold');
  } else {
    const rs = orderReplays(all);
    line(ctx, rs[0]?.prd.nombre ?? '', 200, 40, '#E2E8F0');
    const top = 270;
    const rowH = Math.min(70, (SIZE - 60 - top) / Math.max(1, rs.length));
    const size = Math.max(10, Math.min(40, Math.floor(rowH * 0.6)));
    rs.forEach((r, i) => {
      line(ctx, `${r.factory.nombre} — ${String(r.resultado.minutos)} min`, top + i * rowH + size, size, '#E2E8F0');
    });
  }
}

export function downloadReceipt(one: FactoryReplay | null, all: FactoryReplay[]) {
  if (!one && all.length === 0) return;
  const canvas = document.createElement('canvas');
  drawReceipt(canvas, one, all);
  const prdId = (one ?? all[0]).prd.id;
  const name = receiptFileName(prdId, one ? one.factory.id : 'todas');
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
