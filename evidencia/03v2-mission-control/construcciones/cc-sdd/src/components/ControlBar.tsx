import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatClock } from '../utils/replayEngine';
import type { Speed } from '../App';

interface Props {
  prds: { id: string; nombre: string }[];
  prdId: string;
  factories: { id: string; nombre: string }[];
  fabrica: string;
  isPlaying: boolean;
  speed: Speed;
  timeMs: number;
  durationMs: number;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onTogglePlay: () => void;
  onSpeed: (s: Speed) => void;
  onScrub: (t: number) => void;
  onLoadFile: (f: File) => void;
  onCopyLink: () => void;
  onReceipt: () => void;
}

const SPEEDS: Speed[] = [1, 2, 5, 10];
const btn = 'whitespace-nowrap rounded border border-borde bg-panel px-3 py-1.5 text-sm hover:bg-slate-800';
const sel = 'min-w-0 rounded border border-borde bg-panel px-2 py-1.5 text-sm text-texto';

export default function ControlBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-borde bg-panel px-2 py-2 min-[1100px]:h-16 min-[1100px]:flex-nowrap min-[1100px]:py-0 md:gap-x-3 md:px-4"
    >
      <h1 className="order-1 whitespace-nowrap text-base font-semibold">Mission Control</h1>
      <select
        data-testid="select-prd"
        aria-label="PRD"
        value={p.prdId}
        onChange={(e) => p.onPrd(e.target.value)}
        className={`${sel} order-2 min-w-0 flex-1 md:order-2 md:w-36 md:flex-none`}
      >
        {p.prds.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
      </select>
      <select
        data-testid="select-fabrica"
        aria-label="Fábrica"
        value={p.fabrica}
        onChange={(e) => p.onFabrica(e.target.value)}
        className={`${sel} order-3 w-full md:order-3 md:w-36`}
      >
        <option value="todas">Todas las fábricas</option>
        {p.factories.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
      </select>
      <button
        type="button"
        data-testid="btn-play"
        data-estado={p.isPlaying ? 'playing' : 'paused'}
        aria-label={p.isPlaying ? 'Pausa' : 'Reproducir'}
        onClick={p.onTogglePlay}
        className={`${btn} order-4 flex items-center justify-center`}
      >
        {p.isPlaying ? <Pause size={16} /> : <Play size={16} />}
      </button>
      {SPEEDS.map((s) => (
        <button
          key={s}
          type="button"
          data-testid={`velocidad-${s}`}
          aria-pressed={p.speed === s ? 'true' : 'false'}
          onClick={() => p.onSpeed(s)}
          className={`${btn} order-5 mono px-2 ${p.speed === s ? '!bg-sky-700 !border-sky-400' : ''}`}
        >
          {s}x
        </button>
      ))}
      <input
        data-testid="scrubber"
        type="range"
        aria-label="Tiempo de réplica"
        min={0}
        max={p.durationMs}
        step={1}
        value={Math.round(p.timeMs)}
        onChange={(e) => p.onScrub(Number(e.target.value))}
        className="order-7 w-full md:order-6 md:w-auto md:min-w-[120px] md:flex-1"
      />
      <span data-testid="reloj" className="mono order-6 whitespace-nowrap text-sm md:order-7">
        {formatClock(p.timeMs)}
      </span>
      <button type="button" data-testid="cargar-json" onClick={() => fileRef.current?.click()} className={`${btn} order-8`}>
        Cargar JSON
      </button>
      <input
        ref={fileRef}
        data-testid="input-json"
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) p.onLoadFile(f);
        }}
      />
      <button type="button" data-testid="copiar-enlace" onClick={p.onCopyLink} className={`${btn} order-9`}>
        Copiar enlace
      </button>
      <button type="button" data-testid="descargar-recibo" onClick={p.onReceipt} className={`${btn} order-10`}>
        Recibo PNG
      </button>
    </header>
  );
}
