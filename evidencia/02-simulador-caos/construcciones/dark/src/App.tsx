import { useMemo, useState } from 'react';
import ParticleCanvas from './components/ParticleCanvas';
import ControlPanel from './components/ControlPanel';
import LiveMetricsBar from './components/LiveMetricsBar';
import { calculateLiveKPIs, DEFAULT_PARAMS } from './utils/chaosEngine';
import { exportReportPng } from './utils/exportReportPng';
import type { SimulationParams } from './types/simulation';

export default function App() {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  return (
    <div className="min-h-screen bg-[#09090B] p-4 text-zinc-50 md:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <header>
          <h1 className="text-xl font-bold md:text-3xl">¿Por qué fallan el 80% de los proyectos de IA?</h1>
          <p className="text-sm text-zinc-400">Simulador de Caos: Datos vs. IA</p>
        </header>
        <div className="h-[320px] overflow-hidden rounded-lg border border-[#27272A] bg-[#18181B] md:h-[420px]">
          <ParticleCanvas params={params} kpis={kpis} />
        </div>
        <LiveMetricsBar kpis={kpis} />
        <ControlPanel params={params} onChange={setParams} onDownload={() => exportReportPng(params, kpis)} />
      </div>
    </div>
  );
}
