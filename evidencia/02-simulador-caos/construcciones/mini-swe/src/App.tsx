import { useMemo, useState } from 'react';
import ParticleCanvas from './components/ParticleCanvas';
import ControlPanel from './components/ControlPanel';
import LiveMetricsBar from './components/LiveMetricsBar';
import type { SimulationParams } from './types/simulation';
import { calculateLiveKPIs } from './utils/chaosEngine';
import { exportReportPng } from './utils/exportReportPng';

const INITIAL: SimulationParams = { aiHype: 85, dataGovernance: 20, alignment: 35 };

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-50">
      <div className="max-w-6xl mx-auto p-4 md:p-8 flex flex-col gap-6">
        <header>
          <h1 className="text-2xl md:text-3xl font-bold">¿Por qué fallan el 80% de los proyectos de IA?</h1>
          <p className="text-sm text-zinc-400 mt-1">Simulador de Caos: Datos vs. IA</p>
        </header>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          <div className="flex flex-col gap-4 min-w-0">
            <ParticleCanvas params={params} kpis={kpis} />
            <LiveMetricsBar kpis={kpis} />
          </div>
          <ControlPanel params={params} onChange={setParams} onDownload={() => exportReportPng(params, kpis)} />
        </div>
      </div>
    </div>
  );
}
