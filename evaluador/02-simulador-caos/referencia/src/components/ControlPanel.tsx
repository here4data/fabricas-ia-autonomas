import { Download } from 'lucide-react';
import type { SimulationParams } from '../types/simulation';

interface Props { params: SimulationParams; onChange: (p: SimulationParams) => void; onExport: () => void }

const PRESETS: { id: string; label: string; params: SimulationParams }[] = [
  { id: 'preset-caos', label: 'Caos Hype IA', params: { aiHype: 95, dataGovernance: 15, alignment: 25 } },
  { id: 'preset-burocracia', label: 'Burocracia Lenta', params: { aiHype: 25, dataGovernance: 85, alignment: 20 } },
  { id: 'preset-root', label: 'Equilibrio ROOT', params: { aiHype: 80, dataGovernance: 85, alignment: 90 } },
];
const SLIDERS: { id: string; key: keyof SimulationParams; label: string }[] = [
  { id: 'slider-hype', key: 'aiHype', label: 'Velocidad e Inversión en IA (Hype)' },
  { id: 'slider-gobernanza', key: 'dataGovernance', label: 'Gobernanza y Calidad del Dato' },
  { id: 'slider-alineacion', key: 'alignment', label: 'Alineación Ejecutiva (Negocio + TI)' },
];

export default function ControlPanel({ params, onChange, onExport }: Props) {
  return (
    <section className="rounded-xl bg-[#18181B] border border-[#27272A] p-5 flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.id} data-testid={p.id} onClick={() => onChange(p.params)}
            className="rounded-lg border border-[#27272A] px-3 py-2 text-sm text-[#FAFAFA] hover:bg-[#27272A]">{p.label}</button>
        ))}
      </div>
      {SLIDERS.map((s) => (
        <label key={s.id} className="flex flex-col gap-2 text-sm text-[#FAFAFA]">
          <span className="flex justify-between"><span>{s.label}</span><span className="tabular-nums">{params[s.key]}%</span></span>
          <input data-testid={s.id} type="range" min={0} max={100} value={params[s.key]}
            onChange={(e) => onChange({ ...params, [s.key]: Number(e.target.value) })} />
        </label>
      ))}
      <button data-testid="descargar-radiografia" onClick={onExport}
        className="flex items-center justify-center gap-2 rounded-lg bg-[#FAFAFA] text-[#09090B] px-4 py-3 font-semibold">
        <Download size={16} /> Descargar Radiografía PNG
      </button>
    </section>
  );
}
