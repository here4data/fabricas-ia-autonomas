import type { LiveKPIs } from "../types/simulation";

export default function LiveMetricsBar({ kpis }: { kpis: LiveKPIs }) {
  const cards = [
    { id: "kpi-valor", label: "Valor Capturado", value: kpis.valueDeliveredPct, color: "#10B981" },
    { id: "kpi-alucinacion", label: "Alucinaciones", value: kpis.hallucinationRatePct, color: "#EF4444" },
    { id: "kpi-friccion", label: "Deuda Técnica", value: kpis.bottleneckRatePct, color: "#F59E0B" },
  ];
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {cards.map((c) => (
          <div key={c.id} className="rounded-xl border border-[#27272A] bg-[#18181B] p-3 sm:p-4">
            <div className="text-xs text-zinc-400">{c.label}</div>
            <div data-testid={c.id} className="mt-1 text-2xl font-bold sm:text-3xl" style={{ color: c.color }}>
              {c.value}%
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-4">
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
