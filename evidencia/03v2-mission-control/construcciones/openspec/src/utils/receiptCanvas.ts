import type { FactoryReplay } from '../types/replay';
import { orderFactories } from './replayEngine';

const SIZE = 1080;
const MARGIN = 72;
const MAXW = SIZE - MARGIN * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let cur = '';
  const push = () => {
    if (cur) lines.push(cur);
    cur = '';
  };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const trial = cur ? cur + ' ' + word : word;
    if (ctx.measureText(trial).width <= maxW) {
      cur = trial;
      continue;
    }
    push();
    if (ctx.measureText(word).width <= maxW) {
      cur = word;
      continue;
    }
    for (const ch of word) {
      if (ctx.measureText(cur + ch).width > maxW) push();
      cur += ch;
    }
  }
  push();
  return lines.length ? lines : [''];
}

/** Dibuja texto que siempre cabe: reduce la fuente y, si hace falta, parte en líneas. Devuelve la y siguiente. */
function drawFit(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number,
  startPx: number, minPx: number, maxLines: number, color: string, weight = '', family = 'system-ui, sans-serif',
): number {
  let px = startPx;
  let lines: string[] = [];
  for (; px >= minPx; px -= 2) {
    ctx.font = `${weight} ${px}px ${family}`.trim();
    lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines) break;
  }
  if (px < minPx) {
    px = minPx;
    ctx.font = `${weight} ${px}px ${family}`.trim();
    lines = wrap(ctx, text, maxW);
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  let yy = y;
  for (const l of lines) {
    ctx.fillText(l, x, yy);
    yy += Math.round(px * 1.25);
  }
  return yy;
}

function base(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#0F1117';
  ctx.fillRect(36, 36, SIZE - 72, SIZE - 72);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, SIZE - 72, SIZE - 72);
}

export function formatUsd(usd: number | null): string {
  return usd === null ? 'sin precio' : usd.toFixed(2);
}

export function drawReceipt(canvas: HTMLCanvasElement, replays: FactoryReplay[], single: FactoryReplay | null): void {
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  base(ctx);
  let y = MARGIN;
  y = drawFit(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, y, MAXW, 46, 24, 1, '#38BDF8', 'bold') + 16;
  if (single) {
    const r = single;
    y = drawFit(ctx, r.prd.nombre, MARGIN, y, MAXW, 38, 22, 2, '#E2E8F0') + 24;
    y = drawFit(ctx, r.factory.nombre, MARGIN, y, MAXW, 56, 26, 2, '#E2E8F0', 'bold') + 12;
    y = drawFit(ctx, `${r.factory.cliente} · ${r.factory.modelo}`, MARGIN, y, MAXW, 32, 18, 2, '#94A3B8') + 40;
    const res = r.resultado;
    const lines = [
      `${String(res.minutos)} min`,
      `${String(res.tokens)} tokens`,
      res.usd === null ? 'sin precio' : `USD ${res.usd.toFixed(2)}`,
    ];
    for (const l of lines) y = drawFit(ctx, l, MARGIN, y, MAXW, 52, 24, 1, '#E2E8F0', 'bold', MONO) + 14;
    y = drawFit(ctx, `Curva ${res.curva.join(' → ')}`, MARGIN, y, MAXW, 40, 18, 3, '#22D3EE', '', MONO) + 24;
    drawFit(ctx, res.aceptada ? 'Aceptada' : 'No aceptada', MARGIN, y, MAXW, 64, 30, 1, res.aceptada ? '#10B981' : '#F43F5E', 'bold');
  } else {
    const ordered = orderFactories(replays);
    const prdNombre = ordered[0]?.prd.nombre ?? '';
    y = drawFit(ctx, prdNombre, MARGIN, y, MAXW, 38, 22, 2, '#E2E8F0') + 24;
    const avail = SIZE - MARGIN - y;
    const n = Math.max(1, ordered.length);
    const rowH = Math.min(80, Math.floor(avail / n));
    const px = Math.max(12, Math.min(34, rowH - 10));
    ordered.forEach((r, i) => {
      const ry = y + i * rowH;
      const minTxt = `${String(r.resultado.minutos)} min`;
      ctx.font = `bold ${px}px ${MONO}`;
      const minW = ctx.measureText(minTxt).width;
      ctx.fillStyle = '#E2E8F0';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(minTxt, MARGIN + MAXW - minW, ry);
      let fpx = px;
      ctx.font = `${fpx}px system-ui, sans-serif`;
      while (fpx > 8 && ctx.measureText(r.factory.nombre).width > MAXW - minW - 24) {
        fpx -= 1;
        ctx.font = `${fpx}px system-ui, sans-serif`;
      }
      ctx.fillText(r.factory.nombre, MARGIN, ry);
    });
  }
}

export function downloadReceipt(replays: FactoryReplay[], single: FactoryReplay | null): void {
  if (replays.length === 0 && !single) return;
  const canvas = document.createElement('canvas');
  drawReceipt(canvas, replays, single);
  const prdId = (single ?? replays[0]).prd.id;
  const name = single ? `factory-replay-${prdId}-${single.factory.id}.png` : `factory-replay-${prdId}-todas.png`;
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
