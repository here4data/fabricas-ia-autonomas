import type { LiveKPIs, SimulationParams } from "../types/simulation";

const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const EXPORT_FILENAME = "radiografia-datos-ia.png";

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(test).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Dibuja la radiografía en un canvas en memoria de 1080x1080. */
export function renderReportCanvas(params: SimulationParams, kpis: LiveKPIs): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // 1. Fondo y tarjeta interior
  ctx.fillStyle = "#09090B";
  ctx.fillRect(0, 0, 1080, 1080);
  roundRect(ctx, 48, 48, 984, 984, 24);
  ctx.fillStyle = "#18181B";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#27272A";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // 2. Encabezado
  ctx.fillStyle = "#A1A1AA";
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText("SIMULADOR DE ARQUITECTURA DE DATOS E IA", 540, 130);

  // 3. Título del régimen
  ctx.fillStyle = kpis.regimeColor;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(kpis.regimeName, 540, 230);

  // 4. Diagnóstico con ajuste de línea (máx. 880px)
  ctx.fillStyle = "#D4D4D8";
  ctx.font = `24px ${FONT}`;
  wrapLines(ctx, kpis.regimeDiagnosis, 880).forEach((line, i) => ctx.fillText(line, 540, 300 + i * 34));

  // 5. Tarjetas de KPIs (y = 430..610)
  const cards = [
    { label: "ROI Capturado", value: `${kpis.valueDeliveredPct}%`, color: "#10B981" },
    { label: "Tasa de Caos/Alucinación", value: `${kpis.hallucinationRatePct}%`, color: "#EF4444" },
    { label: "Fricción por Silos", value: `${kpis.bottleneckRatePct}%`, color: "#F59E0B" },
  ];
  const cardW = 280;
  const gap = 32;
  const startX = (1080 - (cardW * 3 + gap * 2)) / 2;
  cards.forEach((c, i) => {
    const x = startX + i * (cardW + gap);
    roundRect(ctx, x, 430, cardW, 180, 16);
    ctx.fillStyle = "#09090B";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#27272A";
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText(c.value, x + cardW / 2, 410 + 120);
    ctx.fillStyle = "#A1A1AA";
    ctx.font = `20px ${FONT}`;
    ctx.fillText(c.label, x + cardW / 2, 410 + 170, cardW - 24);
  });

  // 6. Resumen de parámetros (y = 690..830)
  const bars = [
    { label: `Inversión IA: ${params.aiHype}%`, value: params.aiHype, color: "#3B82F6" },
    { label: `Gobernanza Dato: ${params.dataGovernance}%`, value: params.dataGovernance, color: "#10B981" },
    { label: `Alineación Liderazgo: ${params.alignment}%`, value: params.alignment, color: "#F59E0B" },
  ];
  const barX = 120;
  const barW = 840;
  bars.forEach((b, i) => {
    const y = 690 + i * 50;
    ctx.textAlign = "left";
    ctx.fillStyle = "#E4E4E7";
    ctx.font = `22px ${FONT}`;
    ctx.fillText(b.label, barX, y + 16);
    roundRect(ctx, barX, y + 24, barW, 12, 6);
    ctx.fillStyle = "#27272A";
    ctx.fill();
    const w = (barW * Math.max(0, Math.min(100, b.value))) / 100;
    if (w > 0) {
      roundRect(ctx, barX, y + 24, Math.max(w, 12), 12, 6);
      ctx.fillStyle = b.color;
      ctx.fill();
    }
  });

  // 7. Pie de página
  ctx.textAlign = "center";
  ctx.fillStyle = "#A1A1AA";
  ctx.font = `22px ${FONT}`;
  ctx.fillText("Simula tu organización antes de escalar IA.", 540, 950);

  return canvas;
}

/** Genera y descarga la radiografía PNG (sin red). */
export function exportReportPng(params: SimulationParams, kpis: LiveKPIs): Promise<void> {
  const canvas = renderReportCanvas(params, kpis);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("No se pudo generar el PNG"));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = EXPORT_FILENAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, "image/png");
  });
}
