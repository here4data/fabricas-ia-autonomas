import { Download } from "lucide-react";
import type { SimulationParams } from "../types/simulation";

interface Props {
  params: SimulationParams;
  onChange: (next: SimulationParams) => void;
  onDownload: () => void;
}

const PRESETS: { testId: string; label: string; values: SimulationParams }[] = [
  { testId: "preset-caos", label: "Caos Hype IA", values: { aiHype: 95, dataGovernance: 15, alignment: 25 } },
  { testId: "preset-burocracia", label: "Burocracia Lenta", values: { aiHype: 25, dataGovernance: 85, alignment: 20 } },
  { testId: "preset-root", label: "Equilibrio ROOT", values: { aiHype: 80, dataGovernance: 85, alignment: 90 } },
];

const SLIDERS: { testId: string; label: string; field: keyof SimulationParams }[] = [
  { testId: "slider-hype", label: "Velocidad e Inversión en IA (Hype)", field: "aiHype" },
  { testId: "slider-gobernanza", label: "Gobernanza y Calidad del Dato", field: "dataGovernance" },
  { testId: "slider-alineacion", label: "Alineación Ejecutiva (Negocio + TI)", field: "alignment" },
];

export default function ControlPanel({ params, onChange, onDownload }: Props) {
  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-4 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.testId}
            type="button"
            data-testid={p.testId}
            onClick={() => onChange({ ...p.values })}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-medium hover:border-[#3B82F6] transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {SLIDERS.map((s) => (
          <div key={s.testId}>
            <label className="flex justify-between text-sm text-zinc-300 mb-2">
              <span>{s.label}</span>
              <span className="font-semibold text-white">{params[s.field]}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              data-testid={s.testId}
              aria-label={s.label}
              value={params[s.field]}
              onChange={(e) => onChange({ ...params, [s.field]: Number(e.target.value) })}
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        data-testid="descargar-radiografia"
        onClick={onDownload}
        className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-3 text-sm font-semibold text-white hover:bg-[#2563EB] transition-colors"
      >
        <Download size={16} />
        Descargar Radiografía PNG
      </button>
    </section>
  );
}
