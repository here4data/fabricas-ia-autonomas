import { useMemo, useState } from "react";
import ControlPanel from "./components/ControlPanel";
import LiveMetricsBar from "./components/LiveMetricsBar";
import ParticleCanvas from "./components/ParticleCanvas";
import type { SimulationParams } from "./types/simulation";
import { INITIAL_PARAMS, calculateLiveKPIs } from "./utils/chaosEngine";
import { exportReportPng } from "./utils/exportReportPng";

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  return (
    <div className="mx-auto min-h-screen max-w-6xl bg-[#09090B] px-4 py-6 text-zinc-50">
      <header className="mb-6">
        <h1 className="text-2xl font-bold sm:text-3xl">¿Por qué fallan el 80% de los proyectos de IA?</h1>
        <p className="mt-1 text-sm text-zinc-400">Simulador de Caos: Datos vs. IA</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <ParticleCanvas params={params} kpis={kpis} />
          <LiveMetricsBar kpis={kpis} />
        </div>
        <ControlPanel params={params} onChange={setParams} onDownload={() => exportReportPng(params, kpis)} />
      </div>
    </div>
  );
}
