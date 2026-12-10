import { Download, Flame, Hourglass, Scale } from "lucide-react";
import type { SimulationParams } from "../types/simulation";
import { PRESETS } from "../utils/chaosEngine";

interface Props {
  params: SimulationParams;
  onChange: (next: SimulationParams) => void;
  onDownload: () => void;
}

const SLIDERS: {
  key: keyof SimulationParams;
  label: string;
  testId: string;
}[] = [
  { key: "aiHype", label: "Velocidad e Inversión en IA (Hype)", testId: "slider-hype" },
  { key: "dataGovernance", label: "Gobernanza y Calidad del Dato", testId: "slider-gobernanza" },
  { key: "alignment", label: "Alineación Ejecutiva (Negocio + TI)", testId: "slider-alineacion" },
];

const PRESET_BUTTONS = [
  { id: "caos", label: "Caos Hype IA", testId: "preset-caos", Icon: Flame, params: PRESETS.caos },
  { id: "burocracia", label: "Burocracia Lenta", testId: "preset-burocracia", Icon: Hourglass, params: PRESETS.burocracia },
  { id: "root", label: "Equilibrio ROOT", testId: "preset-root", Icon: Scale, params: PRESETS.root },
] as const;

export default function ControlPanel({ params, onChange, onDownload }: Props) {
  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PRESET_BUTTONS.map(({ id, label, testId, Icon, params: preset }) => (
          <button
            key={id}
            type="button"
            data-testid={testId}
            onClick={() => onChange({ ...preset })}
            className="flex items-center justify-center gap-2 rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-[#27272A] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-5">
        {SLIDERS.map(({ key, label, testId }) => (
          <div key={key}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor={testId} className="text-sm text-zinc-300">
                {label}
              </label>
              <span className="text-sm font-semibold tabular-nums text-zinc-50">{params[key]}%</span>
            </div>
            <input
              id={testId}
              data-testid={testId}
              className="sim-range"
              type="range"
              min={0}
              max={100}
              step={1}
              value={params[key]}
              onChange={(e) => onChange({ ...params, [key]: Number(e.target.value) })}
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        data-testid="descargar-radiografia"
        onClick={onDownload}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
      >
        <Download size={18} aria-hidden="true" />
        Descargar Radiografía PNG
      </button>
    </section>
  );
}
