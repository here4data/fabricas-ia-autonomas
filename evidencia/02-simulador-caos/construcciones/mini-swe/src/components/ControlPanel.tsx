import { Download } from 'lucide-react';
import type { SimulationParams } from '../types/simulation';

interface Props {
  params: SimulationParams;
  onChange: (next: SimulationParams) => void;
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
    <div className="rounded-xl border border-[#27272A] bg-[#18181B] p-5 flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={p.id}
            onClick={() => onChange({ ...p.values })}
            className="px-3 py-2 text-sm rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#27272A] transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>

      {sliders.map((s) => (
        <label key={s.id} className="flex flex-col gap-2 text-sm">
          <span className="flex justify-between">
            <span>{s.label}</span>
            <span className="font-semibold">{params[s.key]}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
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
        className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold transition-colors"
      >
        <Download size={18} />
        Descargar Radiografía PNG
      </button>
    </div>
  );
}
