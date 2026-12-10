import type { FactoryReplay } from '../types/replay';
import { curva, fmtInt, fmtUsd, sortReplays } from './replayEngine';

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1080;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#050507'; ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 4; ctx.strokeRect(40, 40, 1000, 1000);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  return [c, ctx];
}

function fit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, max = 940) {
  let s = size;
  ctx.fillStyle = color;
  do { ctx.font = `bold ${s}px ui-monospace, Menlo, Consolas, monospace`; s -= 2; } while (ctx.measureText(text).width > max && s > 12);
  ctx.fillText(text, x, y);
}

function download(c: HTMLCanvasElement, name: string) {
  c.toBlob((b) => {
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
}

export function receiptFactory(r: FactoryReplay) {
  const [c, ctx] = canvas();
  const res = r.resultado;
  fit(ctx, 'AI FACTORY MISSION CONTROL', 80, 90, 44, '#38BDF8');
  fit(ctx, r.prd.nombre, 80, 170, 34, '#E2E8F0');
  fit(ctx, r.factory.nombre, 80, 250, 56, '#FFFFFF');
  fit(ctx, `${r.factory.cliente} · ${r.factory.modelo}`, 80, 330, 30, '#94A3B8');
  const lines = [`${res.minutos} min`, `${fmtInt(res.tokens)} tokens`, res.usd === null ? 'sin precio' : `USD ${fmtUsd(res.usd)}`,
    `Curva ${curva(res.curva)}`, res.aceptada ? 'Aceptada' : 'No aceptada'];
  lines.forEach((l, i) => fit(ctx, l, 80, 450 + i * 90, 46, i === 4 ? (res.aceptada ? '#10B981' : '#F43F5E') : '#E2E8F0'));
  download(c, `factory-replay-${r.prd.id}-${r.factory.id}.png`);
}

export function receiptAll(rs: FactoryReplay[]) {
  const [c, ctx] = canvas();
  const sorted = sortReplays(rs);
  fit(ctx, 'AI FACTORY MISSION CONTROL', 80, 90, 44, '#38BDF8');
  fit(ctx, sorted[0].prd.nombre, 80, 170, 34, '#E2E8F0');
  const step = Math.min(90, 760 / Math.max(1, sorted.length));
  sorted.forEach((r, i) => {
    fit(ctx, r.factory.nombre, 80, 260 + i * step, Math.min(40, step - 14), '#FFFFFF', 560);
    fit(ctx, `${r.resultado.minutos} min`, 700, 260 + i * step, Math.min(40, step - 14), '#10B981', 300);
  });
  download(c, `factory-replay-${sorted[0].prd.id}-todas.png`);
}
