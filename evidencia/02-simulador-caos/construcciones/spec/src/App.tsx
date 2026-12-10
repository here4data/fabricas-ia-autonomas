import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { SimulationParams } from "./types/simulation";
import { calculateLiveKPIs } from "./utils/chaosEngine";
import { exportReportPng } from "./utils/exportReportPng";
import ParticleCanvas from "./components/ParticleCanvas";
import ControlPanel from "./components/ControlPanel";
import LiveMetricsBar from "./components/LiveMetricsBar";

const INITIAL: SimulationParams = { aiHype: 85, dataGovernance: 20, alignment: 35 };

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL);
  const kpis = useMemo(() => calculateLiveKPIs(params), [params]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Simulador de Caos: Datos vs. IA</h1>
            <p className="text-zinc-400 text-sm sm:text-base">¿Por qué fallan el 80% de los proyectos de IA?</p>
          </div>
          <button
            type="button"
            data-testid="descargar-radiografia"
            onClick={() => void exportReportPng(params, kpis)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-500 hover:bg-blue-400 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            <Download size={16} />
            Descargar Radiografía PNG
          </button>
        </header>

        <ParticleCanvas params={params} kpis={kpis} />

        <LiveMetricsBar kpis={kpis} />

        <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-4 sm:p-5">
          <ControlPanel params={params} onChange={setParams} />
        </section>
      </div>
    </div>
  );
}
