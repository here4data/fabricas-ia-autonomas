import { Pause, Play, Upload, Link2, Image } from 'lucide-react';
import { formatClock } from '../utils/replayEngine';

export interface ControlBarProps {
  prds: { id: string; nombre: string }[];
  prdId: string;
  fabricas: { id: string; nombre: string }[];
  fabrica: string;
  isPlaying: boolean;
  speed: 1 | 2 | 5 | 10;
  timeMs: number;
  durationMs: number;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onTogglePlay: () => void;
  onSpeed: (s: 1 | 2 | 5 | 10) => void;
  onScrub: (ms: number) => void;
  onLoadClick: () => void;
  onFile: (file: File) => void;
  onCopy: () => void;
  onReceipt: () => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

const btn =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E293B] bg-[#0F1117] px-3 py-1.5 text-sm text-[#E2E8F0] hover:bg-[#1E293B]';
const sel =
  'h-9 rounded-md border border-[#1E293B] bg-[#0F1117] px-2 text-sm text-[#E2E8F0] min-w-0';

export default function ControlBar(p: ControlBarProps) {
  const speeds: (1 | 2 | 5 | 10)[] = [1, 2, 5, 10];
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#1E293B] bg-[#050507] px-4 py-2 md:h-16 md:flex-nowrap md:py-0"
    >
      <div className="order-1 flex w-full items-center gap-3 md:contents">
        <h1 className="whitespace-nowrap text-base font-semibold md:order-1">Mission Control</h1>
        <select
          data-testid="select-prd"
          value={p.prdId}
          onChange={(e) => p.onPrd(e.target.value)}
          className={`${sel} min-w-0 flex-1 md:order-2 md:w-28 md:flex-none`}
        >
          {p.prds.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombre}
            </option>
          ))}
        </select>
      </div>
      <select
        data-testid="select-fabrica"
        value={p.fabrica}
        onChange={(e) => p.onFabrica(e.target.value)}
        className={`${sel} order-2 w-full md:order-3 md:w-28`}
      >
        <option value="todas">Todas las fábricas</option>
        {p.fabricas.map((f) => (
          <option key={f.id} value={f.id}>
            {f.nombre}
          </option>
        ))}
      </select>
      <div className="order-3 flex w-full flex-wrap items-center gap-2 md:contents">
        <button
          data-testid="btn-play"
          data-estado={p.isPlaying ? 'playing' : 'paused'}
          onClick={p.onTogglePlay}
          aria-label={p.isPlaying ? 'Pausa' : 'Reproducir'}
          className={`${btn} md:order-4`}
        >
          {p.isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div className="flex items-center gap-1 md:order-5">
          {speeds.map((s) => (
            <button
              key={s}
              data-testid={`velocidad-${s}`}
              aria-pressed={p.speed === s}
              onClick={() => p.onSpeed(s)}
              className={`${btn} mono px-2 ${p.speed === s ? '!border-[#38BDF8] !bg-[#1E293B]' : ''}`}
            >
              {s}x
            </button>
          ))}
        </div>
        <span data-testid="reloj" className="mono whitespace-nowrap text-sm md:order-7">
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
        className="order-4 w-full md:order-6 md:w-auto md:min-w-[120px] md:flex-1"
      />
      <div className="order-5 flex w-full flex-wrap items-center gap-2 md:order-8 md:w-auto md:flex-nowrap">
        <button data-testid="cargar-json" onClick={p.onLoadClick} className={btn}>
          <Upload size={14} /> Cargar JSON
        </button>
        <input
          data-testid="input-json"
          ref={p.fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
            e.target.value = '';
          }}
        />
        <button data-testid="copiar-enlace" onClick={p.onCopy} className={btn}>
          <Link2 size={14} /> Copiar enlace
        </button>
        <button data-testid="descargar-recibo" onClick={p.onReceipt} className={btn}>
          <Image size={14} /> Recibo PNG
        </button>
      </div>
    </header>
  );
}
