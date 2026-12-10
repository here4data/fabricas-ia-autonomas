import { Download } from 'lucide-react';
import type { SimulationParams } from '../types/simulation';
import { PRESETS } from '../utils/chaosEngine';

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
  { key: 'aiHype', label: 'Velocidad e Inversión en IA (Hype)', testId: 'slider-hype' },
  { key: 'dataGovernance', label: 'Gobernanza y Calidad del Dato', testId: 'slider-gobernanza' },
  { key: 'alignment', label: 'Alineación Ejecutiva (Negocio + TI)', testId: 'slider-alineacion' },
];

const PRESET_BUTTONS: { id: keyof typeof PRESETS; label: string; testId: string }[] = [
  { id: 'caos', label: 'Caos Hype IA', testId: 'preset-caos' },
  { id: 'burocracia', label: 'Burocracia Lenta', testId: 'preset-burocracia' },
  { id: 'root', label: 'Equilibrio ROOT', testId: 'preset-root' },
];

export default function ControlPanel({ params, onChange, onDownload }: Props) {
  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-4 flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {PRESET_BUTTONS.map((b) => (
          <button
            key={b.id}
            type="button"
            data-testid={b.testId}
            onClick={() => onChange({ ...PRESETS[b.id] })}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-medium text-zinc-100 hover:border-zinc-500"
          >
            {b.label}
          </button>
        ))}
      </div>

      {SLIDERS.map((s) => (
        <label key={s.key} className="flex flex-col gap-2 text-sm text-zinc-300">
          <span className="flex justify-between">
            <span>{s.label}</span>
            <span className="font-semibold text-zinc-100">{params[s.key]}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            data-testid={s.testId}
            value={params[s.key]}
            onChange={(e) => {
              const v = Math.min(100, Math.max(0, Number(e.target.value)));
              onChange({ ...params, [s.key]: v });
            }}
          />
        </label>
      ))}

      <button
        type="button"
        data-testid="descargar-radiografia"
        onClick={onDownload}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500"
      >
        <Download size={16} aria-hidden="true" />
        Descargar Radiografía PNG
      </button>
    </section>
  );
}
