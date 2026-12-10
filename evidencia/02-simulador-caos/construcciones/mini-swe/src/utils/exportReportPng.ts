import type { LiveKPIs, SimulationParams } from '../types/simulation';

const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function renderReportCanvas(params: SimulationParams, kpis: LiveKPIs): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#18181B';
  ctx.fillRect(48, 48, 984, 984);
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 984, 984);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#A1A1AA';
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('SIMULADOR DE ARQUITECTURA DE DATOS E IA', 100, 130);

  ctx.fillStyle = kpis.regimeColor;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(kpis.regimeName, 100, 230);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = `24px ${FONT}`;
  const lines = wrapLines(ctx, kpis.regimeDiagnosis, 880);
  lines.forEach((l, i) => ctx.fillText(l, 100, 300 + i * 34));

  const cards = [
    { label: 'ROI Capturado', value: kpis.valueDeliveredPct, color: '#10B981' },
    { label: 'Tasa de Caos/Alucinación', value: kpis.hallucinationRatePct, color: '#EF4444' },
    { label: 'Fricción por Silos', value: kpis.bottleneckRatePct, color: '#F59E0B' },
  ];
  const cw = 280;
  const gap = 24;
  cards.forEach((c, i) => {
    const x = 100 + i * (cw + gap);
    ctx.fillStyle = '#09090B';
    ctx.fillRect(x, 430, cw, 180);
    ctx.strokeStyle = '#27272A';
    ctx.strokeRect(x, 430, cw, 180);
    ctx.fillStyle = c.color;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`${c.value}%`, x + 24, 520);
    ctx.fillStyle = '#D4D4D8';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(c.label, x + 24, 575, cw - 40);
  });

  const bars = [
    { label: `Inversión IA: ${params.aiHype}%`, v: params.aiHype, color: '#3B82F6' },
    { label: `Gobernanza Dato: ${params.dataGovernance}%`, v: params.dataGovernance, color: '#10B981' },
    { label: `Alineación Liderazgo: ${params.alignment}%`, v: params.alignment, color: '#F59E0B' },
  ];
  bars.forEach((b, i) => {
    const y = 690 + i * 50;
    ctx.fillStyle = '#D4D4D8';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(b.label, 100, y + 20, 340);
    ctx.fillStyle = '#27272A';
    ctx.fillRect(460, y + 4, 520, 20);
    ctx.fillStyle = b.color;
    ctx.fillRect(460, y + 4, (520 * b.v) / 100, 20);
  });

  ctx.fillStyle = '#A1A1AA';
  ctx.font = `22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Simula tu organización antes de escalar IA.', 540, 950);

  return canvas;
}

export function exportReportPng(params: SimulationParams, kpis: LiveKPIs): void {
  const canvas = renderReportCanvas(params, kpis);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'radiografia-datos-ia.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
