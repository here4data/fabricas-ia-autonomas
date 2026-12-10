import type { LiveKPIs, SimulationParams } from "../types/simulation";

const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function renderReport(canvas: HTMLCanvasElement, params: SimulationParams, kpis: LiveKPIs): void {
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#09090B";
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = "#18181B";
  ctx.fillRect(48, 48, 984, 984);
  ctx.strokeStyle = "#27272A";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 984, 984);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#A1A1AA";
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText("SIMULADOR DE ARQUITECTURA DE DATOS E IA", 540, 130);

  ctx.fillStyle = kpis.regimeColor;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(kpis.regimeName, 540, 230, 940);

  ctx.fillStyle = "#D4D4D8";
  ctx.font = `24px ${FONT}`;
  wrapText(ctx, kpis.regimeDiagnosis, 880).forEach((l, i) => ctx.fillText(l, 540, 300 + i * 34));

  const cards = [
    { label: "ROI Capturado", value: kpis.valueDeliveredPct, color: "#10B981" },
    { label: "Tasa de Caos/Alucinación", value: kpis.hallucinationRatePct, color: "#EF4444" },
    { label: "Fricción por Silos", value: kpis.bottleneckRatePct, color: "#F59E0B" },
  ];
  cards.forEach((c, i) => {
    const x = 90 + i * 310;
    ctx.fillStyle = "#09090B";
    ctx.fillRect(x, 430, 280, 180);
    ctx.strokeStyle = "#27272A";
    ctx.strokeRect(x, 430, 280, 180);
    ctx.fillStyle = c.color;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText(`${c.value}%`, x + 140, 530);
    ctx.fillStyle = "#A1A1AA";
    ctx.font = `20px ${FONT}`;
    ctx.fillText(c.label, x + 140, 580, 260);
  });

  const bars = [
    { label: `Inversión IA: ${params.aiHype}%`, value: params.aiHype, color: "#3B82F6" },
    { label: `Gobernanza Dato: ${params.dataGovernance}%`, value: params.dataGovernance, color: "#10B981" },
    { label: `Alineación Liderazgo: ${params.alignment}%`, value: params.alignment, color: "#F59E0B" },
  ];
  ctx.textAlign = "left";
  bars.forEach((b, i) => {
    const y = 690 + i * 48;
    ctx.fillStyle = "#D4D4D8";
    ctx.font = `22px ${FONT}`;
    ctx.fillText(b.label, 110, y + 26, 380);
    ctx.fillStyle = "#27272A";
    ctx.fillRect(510, y + 6, 460, 24);
    ctx.fillStyle = b.color;
    ctx.fillRect(510, y + 6, (460 * b.value) / 100, 24);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#A1A1AA";
  ctx.font = `24px ${FONT}`;
  ctx.fillText("Simula tu organización antes de escalar IA.", 540, 950);
}

export async function exportReportPng(params: SimulationParams, kpis: LiveKPIs): Promise<void> {
  const canvas = document.createElement("canvas");
  renderReport(canvas, params, kpis);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "radiografia-datos-ia.png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
