import type { LiveKPIs } from '../types/simulation';

export default function LiveMetricsBar({ kpis }: { kpis: LiveKPIs }) {
  const items = [
    { label: 'Valor Capturado', testId: 'kpi-valor', value: kpis.valueDeliveredPct, color: '#10B981' },
    { label: 'Alucinaciones', testId: 'kpi-alucinacion', value: kpis.hallucinationRatePct, color: '#EF4444' },
    { label: 'Deuda Técnica', testId: 'kpi-friccion', value: kpis.bottleneckRatePct, color: '#F59E0B' },
  ];
  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-5 flex flex-col gap-4">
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
        <p data-testid="regimen-diagnostico" className="mt-1 text-sm text-zinc-300">
          {kpis.regimeDiagnosis}
        </p>
      </div>
    </section>
  );
}
