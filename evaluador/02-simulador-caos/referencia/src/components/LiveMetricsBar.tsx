import type { LiveKPIs } from '../types/simulation';

export default function LiveMetricsBar({ kpis }: { kpis: LiveKPIs }) {
  const items: [string, string, number, string][] = [
    ['kpi-valor', 'Valor Capturado', kpis.valueDeliveredPct, '#10B981'],
    ['kpi-alucinacion', 'Alucinaciones', kpis.hallucinationRatePct, '#EF4444'],
    ['kpi-friccion', 'Deuda Técnica', kpis.bottleneckRatePct, '#F59E0B'],
  ];
  return (
    <section className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3">
        {items.map(([id, label, v, color]) => (
          <div key={id} className="rounded-xl bg-[#18181B] border border-[#27272A] p-3">
            <p className="text-xs text-[#A1A1AA]">{label}</p>
            <p data-testid={id} className="text-2xl font-bold tabular-nums" style={{ color }}>{v}%</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl bg-[#18181B] border border-[#27272A] p-4">
        <p data-testid="regimen-nombre" className="text-lg font-bold" style={{ color: kpis.regimeColor }}>{kpis.regimeName}</p>
        <p data-testid="regimen-diagnostico" className="text-sm text-[#D4D4D8] mt-1">{kpis.regimeDiagnosis}</p>
      </div>
    </section>
  );
}
