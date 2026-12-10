import type { LiveKPIs, SimulationParams } from '../types/simulation';

const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderReportCanvas(params: SimulationParams, kpis: LiveKPIs): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Fondo y tarjeta
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#18181B';
  ctx.fillRect(48, 48, 984, 984);
  ctx.strokeStyle = '#27272A';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 984, 984);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // 2. Encabezado
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('SIMULADOR DE ARQUITECTURA DE DATOS E IA', 540, 130);

  // 3. Régimen
  ctx.fillStyle = kpis.regimeColor;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(kpis.regimeName, 540, 230);

  // 4. Diagnóstico
  ctx.fillStyle = '#D4D4D8';
  ctx.font = `24px ${FONT}`;
  wrapLines(ctx, kpis.regimeDiagnosis, 880).forEach((l, i) => ctx.fillText(l, 540, 300 + i * 34));

  // 5. KPIs
  const cards = [
    { label: 'ROI Capturado', value: kpis.valueDeliveredPct, color: '#10B981' },
    { label: 'Tasa de Caos/Alucinación', value: kpis.hallucinationRatePct, color: '#EF4444' },
    { label: 'Fricción por Silos', value: kpis.bottleneckRatePct, color: '#F59E0B' },
  ];
  const cw = 280;
  const gap = 20;
  const startX = (1080 - (cw * 3 + gap * 2)) / 2;
  cards.forEach((c, i) => {
    const x = startX + i * (cw + gap);
    ctx.fillStyle = '#09090B';
    roundRect(ctx, x, 430, cw, 180, 16);
    ctx.fill();
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`${c.value}%`, x + cw / 2, 535);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(c.label, x + cw / 2, 580);
  });

  // 6. Parámetros
  const bars = [
    { label: `Inversión IA: ${params.aiHype}%`, v: params.aiHype },
    { label: `Gobernanza Dato: ${params.dataGovernance}%`, v: params.dataGovernance },
    { label: `Alineación Liderazgo: ${params.alignment}%`, v: params.alignment },
  ];
  ctx.textAlign = 'left';
  bars.forEach((b, i) => {
    const y = 690 + i * 50;
    ctx.fillStyle = '#D4D4D8';
    ctx.font = `22px ${FONT}`;
    ctx.fillText(b.label, 100, y + 20);
    ctx.fillStyle = '#27272A';
    ctx.fillRect(520, y + 4, 460, 20);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(520, y + 4, (460 * b.v) / 100, 20);
  });

  // 7. Pie
  ctx.textAlign = 'center';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `24px ${FONT}`;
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
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
