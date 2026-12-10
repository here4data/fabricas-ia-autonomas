import type { LiveKPIs } from '../types/simulation';

interface Props {
  kpis: LiveKPIs;
}

export default function LiveMetricsBar({ kpis }: Props) {
  const cards = [
    { label: 'Valor Capturado', testId: 'kpi-valor', value: kpis.valueDeliveredPct, color: '#10B981' },
    { label: 'Alucinaciones', testId: 'kpi-alucinacion', value: kpis.hallucinationRatePct, color: '#EF4444' },
    { label: 'Deuda Técnica', testId: 'kpi-friccion', value: kpis.bottleneckRatePct, color: '#F59E0B' },
  ];
  return (
    <section className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3">
        {cards.map((c) => (
          <div key={c.testId} className="rounded-xl border border-[#27272A] bg-[#18181B] p-3">
            <div className="text-xs text-zinc-400">{c.label}</div>
            <div data-testid={c.testId} className="text-2xl font-bold" style={{ color: c.color }}>
              {c.value}%
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-4">
        <div data-testid="regimen-nombre" className="text-lg font-bold" style={{ color: kpis.regimeColor }}>
          {kpis.regimeName}
        </div>
        <p data-testid="regimen-diagnostico" className="mt-1 text-sm text-zinc-300">
          {kpis.regimeDiagnosis}
        </p>
      </div>
    </section>
  );
}
