import { useMemo, useState } from 'react';
import ControlPanel from './components/ControlPanel';
import LiveMetricsBar from './components/LiveMetricsBar';
import ParticleCanvas from './components/ParticleCanvas';
import type { SimulationParams } from './types/simulation';
import { calculateLiveKPIs } from './utils/chaosEngine';
import { exportReportPng } from './utils/exportReportPng';

export default function App() {
  const [params, setParams] = useState<SimulationParams>({
    aiHype: 85,
    dataGovernance: 20,
    alignment: 35,
  });
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  return (
    <main className="min-h-screen bg-[#09090B] text-zinc-50 p-4 sm:p-6">
      <div className="mx-auto max-w-6xl flex flex-col gap-4">
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold">¿Por qué fallan el 80% de los proyectos de IA?</h1>
          <p className="text-sm text-zinc-400 mt-1">Simulador de Caos: Datos vs. IA</p>
        </header>
        <ParticleCanvas params={params} kpis={kpis} />
        <LiveMetricsBar kpis={kpis} />
        <ControlPanel params={params} onChange={setParams} onDownload={() => exportReportPng(params, kpis)} />
      </div>
    </main>
  );
}
