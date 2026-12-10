import { Download } from 'lucide-react';
import type { SimulationParams } from '../types/simulation';

interface Props {
  params: SimulationParams;
  onChange: (p: SimulationParams) => void;
  onDownload: () => void;
}

const PRESETS: { id: string; label: string; values: SimulationParams }[] = [
  { id: 'preset-caos', label: 'Caos Hype IA', values: { aiHype: 95, dataGovernance: 15, alignment: 25 } },
  { id: 'preset-burocracia', label: 'Burocracia Lenta', values: { aiHype: 25, dataGovernance: 85, alignment: 20 } },
  { id: 'preset-root', label: 'Equilibrio ROOT', values: { aiHype: 80, dataGovernance: 85, alignment: 90 } },
];

export default function ControlPanel({ params, onChange, onDownload }: Props) {
  const sliders: { id: string; label: string; key: keyof SimulationParams }[] = [
    { id: 'slider-hype', label: 'Velocidad e Inversión en IA (Hype)', key: 'aiHype' },
    { id: 'slider-gobernanza', label: 'Gobernanza y Calidad del Dato', key: 'dataGovernance' },
    { id: 'slider-alineacion', label: 'Alineación Ejecutiva (Negocio + TI)', key: 'alignment' },
  ];
  return (
    <div className="space-y-5 rounded-lg border border-[#27272A] bg-[#18181B] p-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={p.id}
            onClick={() => onChange({ ...p.values })}
            className="rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-medium hover:bg-[#27272A]"
          >
            {p.label}
          </button>
        ))}
      </div>
      {sliders.map((s) => (
        <div key={s.id}>
          <label htmlFor={s.id} className="mb-2 flex justify-between text-sm text-zinc-300">
            <span>{s.label}</span>
            <span className="font-semibold text-zinc-50">{params[s.key]}%</span>
          </label>
          <input
            id={s.id}
            data-testid={s.id}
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
        className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
      >
        <Download size={16} />
        Descargar Radiografía PNG
      </button>
    </div>
  );
}
