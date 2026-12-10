import { useCallback, useMemo, useState } from 'react';
import ControlPanel from './components/ControlPanel';
import LiveMetricsBar from './components/LiveMetricsBar';
import ParticleCanvas from './components/ParticleCanvas';
import type { SimulationParams } from './types/simulation';
import { INITIAL_PARAMS, calculateLiveKPIs } from './utils/chaosEngine';
import { exportReportPng } from './utils/exportReportPng';

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);
  const handleDownload = useCallback(() => exportReportPng(params, kpis), [params, kpis]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
        <header>
          <h1 className="text-xl font-bold sm:text-2xl">¿Por qué fallan el 80% de los proyectos de IA?</h1>
          <p className="text-sm text-zinc-400">Simulador de Caos: Datos vs. IA</p>
        </header>
        <LiveMetricsBar kpis={kpis} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
          <ParticleCanvas params={params} kpis={kpis} />
          <ControlPanel params={params} onChange={setParams} onDownload={handleDownload} />
        </div>
      </main>
    </div>
  );
}
