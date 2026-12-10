import type { FactoryReplay } from '../types/replay';
import { fmtUsdOrNone } from './replayEngine';

export type ReceiptInput =
  | { kind: 'fabrica'; replay: FactoryReplay }
  | { kind: 'todas'; prdId: string; prdNombre: string; replays: FactoryReplay[] };

const SIZE = 1080;
const MARGIN = 60;
const MAXW = SIZE - 2 * MARGIN;
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function breakLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const test = cur ? cur + ' ' + word : word;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
      continue;
    }
    if (cur) out.push(cur);
    cur = '';
    let rest = word;
    while (ctx.measureText(rest).width > maxW) {
      let n = rest.length;
      while (n > 1 && ctx.measureText(rest.slice(0, n)).width > maxW) n--;
      out.push(rest.slice(0, n));
      rest = rest.slice(n);
    }
    cur = rest;
  }
  if (cur) out.push(cur);
  return out;
}

// Dibuja texto completo reduciendo la fuente y, si hace falta, partiéndolo en líneas. Devuelve la nueva y.
function drawFit(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number,
  size: number, color: string, weight = '400', family = 'sans-serif', minSize = 22,
): number {
  let s = size;
  const set = () => { ctx.font = `${weight} ${s}px ${family}`; };
  set();
  while (s > minSize && ctx.measureText(text).width > maxW) {
    s -= 2;
    set();
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  const lines = breakLines(ctx, text, maxW);
  for (const ln of lines) {
    ctx.fillText(ln, x, y);
    y += Math.round(s * 1.25);
  }
  return y + 8;
}

export function renderReceipt(canvas: HTMLCanvasElement, input: ReceiptInput): string {
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, SIZE - 60, SIZE - 60);

  let y = MARGIN + 10;
  y = drawFit(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, y, MAXW, 44, '#38BDF8', '700');

  if (input.kind === 'fabrica') {
    const r = input.replay;
    const res = r.resultado;
    y += 20;
    y = drawFit(ctx, r.prd.nombre, MARGIN, y, MAXW, 38, '#E2E8F0', '600');
    y = drawFit(ctx, r.factory.nombre, MARGIN, y, MAXW, 56, '#E2E8F0', '700');
    y = drawFit(ctx, `${r.factory.cliente} · ${r.factory.modelo}`, MARGIN, y, MAXW, 32, '#94A3B8', '400', MONO);
    y += 30;
    y = drawFit(ctx, `${String(res.minutos)} min`, MARGIN, y, MAXW, 48, '#E2E8F0', '600', MONO);
    y = drawFit(ctx, `${String(res.tokens)} tokens`, MARGIN, y, MAXW, 48, '#E2E8F0', '600', MONO);
    y = drawFit(ctx, `USD ${fmtUsdOrNone(res.usd)}`.replace('USD sin precio', 'sin precio'), MARGIN, y, MAXW, 48, '#E2E8F0', '600', MONO);
    y = drawFit(ctx, `Curva ${(res.curva ?? []).join(' → ')}`, MARGIN, y, MAXW, 48, '#E2E8F0', '600', MONO);
    y += 20;
    drawFit(ctx, res.aceptada ? 'Aceptada' : 'No aceptada', MARGIN, y, MAXW, 64, res.aceptada ? '#10B981' : '#F43F5E', '700');
    return `factory-replay-${r.prd.id}-${r.factory.id}.png`;
  }

  y += 20;
  y = drawFit(ctx, input.prdNombre, MARGIN, y, MAXW, 38, '#E2E8F0', '600');
  y += 20;
  const n = Math.max(1, input.replays.length);
  const avail = SIZE - MARGIN - 20 - y;
  const rowH = Math.min(70, Math.floor(avail / n));
  const fs = Math.max(14, Math.min(34, rowH - 10));
  input.replays.forEach((r, i) => {
    const ry = y + i * rowH;
    const min = `${String(r.resultado.minutos)} min`;
    ctx.font = `600 ${fs}px ${MONO}`;
    const mw = ctx.measureText(min).width;
    ctx.font = `400 ${fs}px sans-serif`;
    let name = r.factory.nombre;
    const nameMax = MAXW - mw - 20;
    while (name.length > 1 && ctx.measureText(name).width > nameMax) name = name.slice(0, -1);
    ctx.fillStyle = '#E2E8F0';
    ctx.textBaseline = 'top';
    ctx.fillText(name, MARGIN, ry);
    ctx.font = `600 ${fs}px ${MONO}`;
    ctx.fillText(min, SIZE - MARGIN - mw, ry);
  });
  return `factory-replay-${input.prdId}-todas.png`;
}

export function downloadReceipt(input: ReceiptInput): Promise<void> {
  const canvas = document.createElement('canvas');
  const filename = renderReceipt(canvas, input);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      resolve();
    }, 'image/png');
  });
}
