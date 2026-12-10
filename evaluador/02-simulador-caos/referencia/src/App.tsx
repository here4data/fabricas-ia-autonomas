import { useMemo, useState } from 'react';
import ControlPanel from './components/ControlPanel';
import LiveMetricsBar from './components/LiveMetricsBar';
import ParticleCanvas from './components/ParticleCanvas';
import type { SimulationParams } from './types/simulation';
import { calculateLiveKPIs, INITIAL_PARAMS } from './utils/chaosEngine';
import { exportReportPng } from './utils/exportReportPng';

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);
  return (
    <main className="min-h-screen bg-[#09090B] text-[#FAFAFA] p-4 lg:p-8">
      <header className="max-w-6xl mx-auto mb-6">
        <h1 className="text-2xl lg:text-3xl font-bold">¿Por qué fallan el 80% de los proyectos de IA?</h1>
        <p className="text-[#A1A1AA] text-sm">Simulador de Caos: Datos vs. IA</p>
      </header>
      <div className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <ParticleCanvas params={params} kpis={kpis} />
          <LiveMetricsBar kpis={kpis} />
        </div>
        <ControlPanel params={params} onChange={setParams} onExport={() => exportReportPng(params, kpis)} />
      </div>
    </main>
  );
}
