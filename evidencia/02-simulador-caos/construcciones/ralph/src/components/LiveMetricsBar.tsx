import type { LiveKPIs } from "../types/simulation";

interface Props {
  kpis: LiveKPIs;
}

export default function LiveMetricsBar({ kpis }: Props) {
  const items = [
    { testId: "kpi-valor", label: "Valor Capturado", value: kpis.valueDeliveredPct, color: "#10B981" },
    { testId: "kpi-alucinacion", label: "Alucinaciones", value: kpis.hallucinationRatePct, color: "#EF4444" },
    { testId: "kpi-friccion", label: "Deuda Técnica", value: kpis.bottleneckRatePct, color: "#F59E0B" },
  ];
  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-4 space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {items.map((i) => (
          <div key={i.testId} className="rounded-lg border border-[#27272A] bg-[#09090B] p-3">
            <div className="text-xs text-zinc-400">{i.label}</div>
            <div data-testid={i.testId} className="text-2xl font-bold" style={{ color: i.color }}>
              {i.value}%
            </div>
          </div>
        ))}
      </div>
      <div>
        <div data-testid="regimen-nombre" className="text-lg font-bold" style={{ color: kpis.regimeColor }}>
          {kpis.regimeName}
        </div>
        <p data-testid="regimen-diagnostico" className="text-sm text-zinc-300">
          {kpis.regimeDiagnosis}
        </p>
      </div>
    </section>
  );
}
