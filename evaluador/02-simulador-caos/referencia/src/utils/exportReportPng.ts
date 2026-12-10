import type { LiveKPIs, SimulationParams } from '../types/simulation';

const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, x, y); line = word; y += lineHeight; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}

export function exportReportPng(params: SimulationParams, kpis: LiveKPIs): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#18181B';
  ctx.fillRect(48, 48, 984, 984);
  ctx.strokeStyle = '#27272A';
  ctx.strokeRect(48, 48, 984, 984);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `24px ${FONT}`;
  ctx.fillText('SIMULADOR DE ARQUITECTURA DE DATOS E IA', 540, 130);
  ctx.fillStyle = kpis.regimeColor;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(kpis.regimeName, 540, 230);
  ctx.fillStyle = '#D4D4D8';
  ctx.font = `24px ${FONT}`;
  wrap(ctx, kpis.regimeDiagnosis, 540, 300, 880, 34);
  const cards: [string, string, string][] = [
    ['ROI Capturado', `${kpis.valueDeliveredPct}%`, '#10B981'],
    ['Tasa de Caos/Alucinación', `${kpis.hallucinationRatePct}%`, '#EF4444'],
    ['Fricción por Silos', `${kpis.bottleneckRatePct}%`, '#F59E0B'],
  ];
  cards.forEach(([label, value, color], i) => {
    const x = 96 + i * 304;
    ctx.fillStyle = '#09090B';
    ctx.fillRect(x, 430, 280, 180);
    ctx.fillStyle = color;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(value, x + 140, 530);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `20px ${FONT}`;
    ctx.fillText(label, x + 140, 580);
  });
  const bars: [string, number][] = [
    ['Inversión IA', params.aiHype], ['Gobernanza Dato', params.dataGovernance], ['Alineación Liderazgo', params.alignment],
  ];
  ctx.textAlign = 'left';
  bars.forEach(([label, v], i) => {
    const y = 700 + i * 50;
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`${label}: ${v}%`, 120, y);
    ctx.fillStyle = '#27272A';
    ctx.fillRect(480, y - 18, 480, 18);
    ctx.fillStyle = '#E4E4E7';
    ctx.fillRect(480, y - 18, 4.8 * v, 18);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `24px ${FONT}`;
  ctx.fillText('Simula tu organización antes de escalar IA.', 540, 950);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'radiografia-datos-ia.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
