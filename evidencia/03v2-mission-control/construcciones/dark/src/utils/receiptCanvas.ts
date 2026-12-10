import type { FactoryReplay } from '../types/replay';

const W = 1080;
const MARGIN = 60;

function fit(ctx: CanvasRenderingContext2D, text: string, size: number, weight: string, family: string, maxW: number): string {
  let s = size;
  for (; s > 8; s -= 1) {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
  }
  return ctx.font;
}

function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight = 'normal', mono = false) {
  const family = mono ? 'ui-monospace, Menlo, Consolas, monospace' : 'system-ui, Segoe UI, Arial, sans-serif';
  ctx.fillStyle = color;
  ctx.font = fit(ctx, text, size, weight, family, W - 2 * MARGIN - (x - MARGIN));
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

const usdText = (usd: number | null) => (usd === null ? 'sin precio' : `USD ${usd.toFixed(2)}`);

export function buildReceiptCanvas(replays: FactoryReplay[], prdId: string, fabrica: string): { canvas: HTMLCanvasElement; filename: string } {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = W;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, W);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, W - 60, W - 60);

  const single = fabrica === 'todas' ? null : replays.find((r) => r.factory.id === fabrica) ?? null;
  const prdNombre = replays[0]?.prd.nombre ?? prdId;
  line(ctx, 'AI FACTORY MISSION CONTROL', MARGIN, 120, 48, '#38BDF8', 'bold');
  line(ctx, prdNombre, MARGIN, 190, 40, '#E2E8F0', 'bold');

  if (single) {
    const r = single.resultado;
    line(ctx, single.factory.nombre, MARGIN, 270, 52, '#E2E8F0', 'bold');
    line(ctx, `${single.factory.cliente} · ${single.factory.modelo}`, MARGIN, 330, 32, '#94A3B8', 'normal', true);
    line(ctx, `${String(r.minutos)} min`, MARGIN, 450, 64, '#F59E0B', 'bold', true);
    line(ctx, `${String(r.tokens)} tokens`, MARGIN, 540, 48, '#E2E8F0', 'normal', true);
    line(ctx, usdText(r.usd), MARGIN, 620, 48, '#10B981', 'normal', true);
    line(ctx, `Curva ${(Array.isArray(r.curva) ? r.curva : []).join(' → ')}`, MARGIN, 700, 40, '#22D3EE', 'normal', true);
    line(ctx, r.aceptada ? 'Aceptada' : 'No aceptada', MARGIN, 830, 72, r.aceptada ? '#10B981' : '#F43F5E', 'bold');
    return { canvas, filename: `factory-replay-${prdId}-${single.factory.id}.png` };
  }

  const n = Math.max(1, replays.length);
  const step = Math.min(70, (W - 300 - 100) / n);
  const size = Math.max(12, Math.min(34, Math.floor(step * 0.6)));
  replays.forEach((r, i) => {
    const y = 290 + i * step;
    line(ctx, r.factory.nombre, MARGIN, y, size, '#E2E8F0', 'normal');
    line(ctx, `${String(r.resultado.minutos)} min`, 640, y, size, '#F59E0B', 'normal', true);
  });
  return { canvas, filename: `factory-replay-${prdId}-todas.png` };
}

export function downloadReceipt(replays: FactoryReplay[], prdId: string, fabrica: string): void {
  const { canvas, filename } = buildReceiptCanvas(replays, prdId, fabrica);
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
