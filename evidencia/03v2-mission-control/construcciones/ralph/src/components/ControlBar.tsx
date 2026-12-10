import { useRef } from 'react';
import { Play, Pause } from 'lucide-react';
import { formatClock } from '../utils/replayEngine';

export type Speed = 1 | 2 | 5 | 10;
const SPEEDS: Speed[] = [1, 2, 5, 10];

interface Props {
  prds: { id: string; nombre: string }[];
  prdId: string;
  fabrica: string;
  fabricas: { id: string; nombre: string }[];
  isPlaying: boolean;
  speed: Speed;
  timeMs: number;
  durationMs: number;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onTogglePlay: () => void;
  onSpeed: (s: Speed) => void;
  onScrub: (ms: number) => void;
  onFile: (file: File) => void;
  onCopy: () => void;
  onReceipt: () => void;
}

const btn =
  'whitespace-nowrap shrink-0 rounded border border-slate-700 bg-[#0F1117] px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800';
const sel =
  'min-w-0 rounded border border-slate-700 bg-[#0F1117] px-2 py-1.5 text-sm text-slate-200';

export default function ControlBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-800 bg-[#050507] px-3 py-2 md:h-16 md:flex-nowrap md:py-0"
    >
      <div className="flex w-full items-center gap-2 md:contents">
        <h1 className="m-0 shrink-0 whitespace-nowrap text-base font-bold text-sky-400 md:order-1">Mission Control</h1>
        <select
          data-testid="select-prd"
          className={`${sel} min-w-0 flex-1 md:order-2 md:w-36 md:flex-none`}
          value={p.prdId}
          onChange={(e) => p.onPrd(e.target.value)}
        >
          {p.prds.map((x) => (
            <option key={x.id} value={x.id}>{x.nombre}</option>
          ))}
        </select>
      </div>
      <select
        data-testid="select-fabrica"
        className={`${sel} w-full md:order-3 md:w-36`}
        value={p.fabrica}
        onChange={(e) => p.onFabrica(e.target.value)}
      >
        <option value="todas">Todas las fábricas</option>
        {p.fabricas.map((f) => (
          <option key={f.id} value={f.id}>{f.nombre}</option>
        ))}
      </select>
      <div className="flex w-full items-center gap-2 md:contents">
        <button
          data-testid="btn-play"
          data-estado={p.isPlaying ? 'playing' : 'paused'}
          aria-label={p.isPlaying ? 'Pausa' : 'Reproducir'}
          className={`${btn} md:order-4`}
          onClick={p.onTogglePlay}
        >
          {p.isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        {SPEEDS.map((s) => (
          <button
            key={s}
            data-testid={`velocidad-${s}`}
            aria-pressed={p.speed === s}
            className={`${btn} font-mono md:order-5 ${p.speed === s ? '!border-sky-400 !text-sky-300' : ''}`}
            onClick={() => p.onSpeed(s)}
          >
            {s}x
          </button>
        ))}
        <span
          data-testid="reloj"
          className="ml-auto whitespace-nowrap font-mono text-sm md:order-7 md:ml-0"
        >
          {formatClock(p.timeMs)}
        </span>
      </div>
      <input
        data-testid="scrubber"
        type="range"
        min={0}
        max={p.durationMs}
        step={1}
        value={Math.round(p.timeMs)}
        onChange={(e) => p.onScrub(Number(e.target.value))}
        className="w-full min-w-[120px] md:order-6 md:w-auto md:flex-1"
      />
      <div className="flex w-full flex-wrap items-center gap-2 md:order-8 md:w-auto md:flex-nowrap">
        <button data-testid="cargar-json" className={btn} onClick={() => fileRef.current?.click()}>
          Cargar JSON
        </button>
        <input
          data-testid="input-json"
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
            e.target.value = '';
          }}
        />
        <button data-testid="copiar-enlace" className={btn} onClick={p.onCopy}>Copiar enlace</button>
        <button data-testid="descargar-recibo" className={btn} onClick={p.onReceipt}>Recibo PNG</button>
      </div>
    </header>
  );
}
