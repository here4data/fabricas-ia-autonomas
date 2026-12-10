import { useMemo, useState } from "react";
import type { SimulationParams } from "./types/simulation";
import { DEFAULT_PARAMS, calculateLiveKPIs } from "./utils/chaosEngine";
import { exportReportPng } from "./utils/exportReportPng";
import ParticleCanvas from "./components/ParticleCanvas";
import ControlPanel from "./components/ControlPanel";
import LiveMetricsBar from "./components/LiveMetricsBar";

export default function App() {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-50 p-4 lg:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header>
          <h1 className="text-xl lg:text-3xl font-bold">¿Por qué fallan el 80% de los proyectos de IA?</h1>
          <p className="text-sm text-zinc-400">Simulador de Caos: Datos vs. IA</p>
        </header>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
          <div className="space-y-4">
            <div className="h-[320px] lg:h-[460px] rounded-xl border border-[#27272A] bg-[#18181B] p-1">
              <ParticleCanvas params={params} kpis={kpis} />
            </div>
            <LiveMetricsBar kpis={kpis} />
          </div>
          <ControlPanel params={params} onChange={setParams} onDownload={() => exportReportPng(params, kpis)} />
        </div>
      </div>
    </div>
  );
}
