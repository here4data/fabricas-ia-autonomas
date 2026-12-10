import type { SimulationParams } from "../types/simulation";

interface Props {
  params: SimulationParams;
  onChange: (next: SimulationParams) => void;
}

const PRESETS: { id: string; label: string; values: SimulationParams }[] = [
  { id: "preset-caos", label: "Caos Hype IA", values: { aiHype: 95, dataGovernance: 15, alignment: 25 } },
  { id: "preset-burocracia", label: "Burocracia Lenta", values: { aiHype: 25, dataGovernance: 85, alignment: 20 } },
  { id: "preset-root", label: "Equilibrio ROOT", values: { aiHype: 80, dataGovernance: 85, alignment: 90 } },
];

const SLIDERS: { id: string; key: keyof SimulationParams; label: string }[] = [
  { id: "slider-hype", key: "aiHype", label: "Velocidad e Inversión en IA (Hype)" },
  { id: "slider-gobernanza", key: "dataGovernance", label: "Gobernanza y Calidad del Dato" },
  { id: "slider-alineacion", key: "alignment", label: "Alineación Ejecutiva (Negocio + TI)" },
];

export default function ControlPanel({ params, onChange }: Props) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={p.id}
            onClick={() => onChange({ ...p.values })}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-medium text-zinc-100 hover:border-zinc-500 transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {SLIDERS.map((s) => (
          <div key={s.id}>
            <label htmlFor={s.id} className="flex justify-between text-sm text-zinc-300 mb-2">
              <span>{s.label}</span>
              <span className="font-mono text-zinc-100">{params[s.key]}%</span>
            </label>
            <input
              id={s.id}
              data-testid={s.id}
              type="range"
              min={0}
              max={100}
              step={1}
              value={params[s.key]}
              onChange={(e) => onChange({ ...params, [s.key]: Number(e.target.value) })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
