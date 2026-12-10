import type { LiveKPIs } from '../types/simulation';

interface Props {
  kpis: LiveKPIs;
}

export default function LiveMetricsBar({ kpis }: Props) {
  const items = [
    { id: 'kpi-valor', label: 'Valor Capturado', value: kpis.valueDeliveredPct, color: '#10B981' },
    { id: 'kpi-alucinacion', label: 'Alucinaciones', value: kpis.hallucinationRatePct, color: '#EF4444' },
    { id: 'kpi-friccion', label: 'Deuda Técnica', value: kpis.bottleneckRatePct, color: '#F59E0B' },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        {items.map((i) => (
          <div key={i.id} className="rounded-xl border border-[#27272A] bg-[#18181B] p-3 md:p-4">
            <div className="text-xs text-zinc-400">{i.label}</div>
            <div data-testid={i.id} className="text-2xl md:text-3xl font-bold" style={{ color: i.color }}>
              {i.value}%
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-4">
        <div data-testid="regimen-nombre" className="text-lg md:text-xl font-bold" style={{ color: kpis.regimeColor }}>
          {kpis.regimeName}
        </div>
        <p data-testid="regimen-diagnostico" className="text-sm text-zinc-300 mt-1">
          {kpis.regimeDiagnosis}
        </p>
      </div>
    </div>
  );
}
