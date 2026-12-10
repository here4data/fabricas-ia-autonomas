import type { LiveKPIs } from "../types/simulation";

interface Props {
  kpis: LiveKPIs;
}

export default function LiveMetricsBar({ kpis }: Props) {
  const items = [
    { label: "Valor Capturado", testId: "kpi-valor", value: kpis.valueDeliveredPct, color: "#10B981" },
    { label: "Alucinaciones", testId: "kpi-alucinacion", value: kpis.hallucinationRatePct, color: "#EF4444" },
    { label: "Deuda Técnica", testId: "kpi-friccion", value: kpis.bottleneckRatePct, color: "#F59E0B" },
  ];

  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-4 sm:p-5" aria-live="polite">
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {items.map((it) => (
          <div key={it.testId} className="rounded-lg border border-[#27272A] bg-[#09090B] p-3">
            <div className="text-[11px] uppercase tracking-wide text-zinc-400 sm:text-xs">{it.label}</div>
            <div
              data-testid={it.testId}
              className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl"
              style={{ color: it.color }}
            >
              {it.value}%
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <div data-testid="regimen-nombre" className="text-lg font-bold sm:text-xl" style={{ color: kpis.regimeColor }}>
          {kpis.regimeName}
        </div>
        <p data-testid="regimen-diagnostico" className="mt-1 text-sm text-zinc-300">
          {kpis.regimeDiagnosis}
        </p>
      </div>
    </section>
  );
}
