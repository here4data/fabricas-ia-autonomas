import { Download } from "lucide-react";
import type { SimulationParams } from "../types/simulation";

interface Props {
  params: SimulationParams;
  onChange: (p: SimulationParams) => void;
  onDownload: () => void;
}

const PRESETS: { id: string; label: string; values: SimulationParams }[] = [
  { id: "preset-caos", label: "Caos Hype IA", values: { aiHype: 95, dataGovernance: 15, alignment: 25 } },
  { id: "preset-burocracia", label: "Burocracia Lenta", values: { aiHype: 25, dataGovernance: 85, alignment: 20 } },
  { id: "preset-root", label: "Equilibrio ROOT", values: { aiHype: 80, dataGovernance: 85, alignment: 90 } },
];

const SLIDERS: { id: string; label: string; key: keyof SimulationParams }[] = [
  { id: "slider-hype", label: "Velocidad e Inversión en IA (Hype)", key: "aiHype" },
  { id: "slider-gobernanza", label: "Gobernanza y Calidad del Dato", key: "dataGovernance" },
  { id: "slider-alineacion", label: "Alineación Ejecutiva (Negocio + TI)", key: "alignment" },
];

export default function ControlPanel({ params, onChange, onDownload }: Props) {
  return (
    <aside className="space-y-5 rounded-xl border border-[#27272A] bg-[#18181B] p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={p.id}
            onClick={() => onChange({ ...p.values })}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-medium text-zinc-100 hover:border-zinc-500"
          >
            {p.label}
          </button>
        ))}
      </div>
      {SLIDERS.map((s) => (
        <label key={s.id} className="block">
          <div className="mb-2 flex justify-between text-sm text-zinc-300">
            <span>{s.label}</span>
            <span className="font-semibold text-zinc-100">{params[s.key]}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            data-testid={s.id}
            value={params[s.key]}
            onChange={(e) => onChange({ ...params, [s.key]: Number(e.target.value) })}
          />
        </label>
      ))}
      <button
        type="button"
        data-testid="descargar-radiografia"
        onClick={onDownload}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
      >
        <Download size={16} />
        Descargar Radiografía PNG
      </button>
    </aside>
  );
}
