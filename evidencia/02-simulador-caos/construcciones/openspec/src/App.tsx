import { useCallback, useMemo, useState } from "react";
import ControlPanel from "./components/ControlPanel";
import LiveMetricsBar from "./components/LiveMetricsBar";
import ParticleCanvas from "./components/ParticleCanvas";
import type { SimulationParams } from "./types/simulation";
import { DEFAULT_PARAMS, calculateLiveKPIs } from "./utils/chaosEngine";
import { exportReportPng } from "./utils/exportReportPng";

export default function App() {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [epoch, setEpoch] = useState(0);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  const handleChange = useCallback((next: SimulationParams) => {
    setParams(next);
    setEpoch((e) => e + 1);
  }, []);

  const handleDownload = useCallback(() => {
    void exportReportPng(params, kpis);
  }, [params, kpis]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-50">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <header className="mb-5">
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            Simulador de Caos: Datos vs. IA
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-4xl">¿Por qué fallan el 80% de los proyectos de IA?</h1>
        </header>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-4">
            <ParticleCanvas params={params} kpis={kpis} epoch={epoch} />
            <LiveMetricsBar kpis={kpis} />
          </div>
          <ControlPanel params={params} onChange={handleChange} onDownload={handleDownload} />
        </div>
      </main>
    </div>
  );
}
