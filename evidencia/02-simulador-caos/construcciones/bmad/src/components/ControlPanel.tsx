import { Download } from 'lucide-react';
import type { SimulationParams } from '../types/simulation';

interface Props {
  params: SimulationParams;
  onChange: (params: SimulationParams) => void;
  onDownload: () => void;
}

const PRESETS: { label: string; testId: string; values: SimulationParams }[] = [
  { label: 'Caos Hype IA', testId: 'preset-caos', values: { aiHype: 95, dataGovernance: 15, alignment: 25 } },
  { label: 'Burocracia Lenta', testId: 'preset-burocracia', values: { aiHype: 25, dataGovernance: 85, alignment: 20 } },
  { label: 'Equilibrio ROOT', testId: 'preset-root', values: { aiHype: 80, dataGovernance: 85, alignment: 90 } },
];

const SLIDERS: { key: keyof SimulationParams; label: string; testId: string }[] = [
  { key: 'aiHype', label: 'Velocidad e Inversión en IA (Hype)', testId: 'slider-hype' },
  { key: 'dataGovernance', label: 'Gobernanza y Calidad del Dato', testId: 'slider-gobernanza' },
  { key: 'alignment', label: 'Alineación Ejecutiva (Negocio + TI)', testId: 'slider-alineacion' },
];

export default function ControlPanel({ params, onChange, onDownload }: Props) {
  return (
    <section className="rounded-xl border border-[#27272A] bg-[#18181B] p-5 flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.testId}
            type="button"
            data-testid={p.testId}
            onClick={() => onChange({ ...p.values })}
            className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-medium text-zinc-100 hover:border-zinc-500 transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>
      {SLIDERS.map((s) => (
        <div key={s.key} className="flex flex-col gap-2">
          <label htmlFor={s.testId} className="flex justify-between text-sm text-zinc-300">
            <span>{s.label}</span>
            <span className="font-semibold text-zinc-100">{params[s.key]}%</span>
          </label>
          <input
            id={s.testId}
            data-testid={s.testId}
            type="range"
            min={0}
            max={100}
            value={params[s.key]}
            onChange={(e) => onChange({ ...params, [s.key]: Number(e.target.value) })}
          />
        </div>
      ))}
      <button
        type="button"
        data-testid="descargar-radiografia"
        onClick={onDownload}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-400 transition-colors"
      >
        <Download size={16} aria-hidden="true" />
        Descargar Radiografía PNG
      </button>
    </section>
  );
}
