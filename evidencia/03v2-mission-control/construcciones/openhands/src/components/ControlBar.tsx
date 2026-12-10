import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatClock } from '../utils/replayEngine';

export type Speed = 1 | 2 | 5 | 10;
const SPEEDS: Speed[] = [1, 2, 5, 10];

interface Props {
  prds: { id: string; nombre: string }[];
  fabricas: { id: string; nombre: string }[];
  prd: string;
  fabrica: string;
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
  onCopyLink: () => void;
  onReceipt: () => void;
}

const btn =
  'whitespace-nowrap rounded border border-[#1E293B] bg-[#0F1117] px-2 py-1.5 text-xs font-medium hover:bg-[#1E293B] xl:px-3 xl:text-sm';
const sel =
  'min-w-0 rounded border border-[#1E293B] bg-[#0F1117] px-2 py-1.5 text-sm text-[#E2E8F0] xl:w-36';

export default function ControlBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#1E293B] bg-[#0F1117] px-4 py-3 xl:h-16 xl:flex-nowrap xl:py-0"
    >
      <h1 className="order-1 shrink-0 whitespace-nowrap text-base font-bold">Mission Control</h1>
      <select
        data-testid="select-prd"
        aria-label="PRD"
        className={`order-2 flex-1 ${sel}`}
        value={p.prd}
        onChange={(e) => p.onPrd(e.target.value)}
      >
        {p.prds.map((x) => (
          <option key={x.id} value={x.id}>{x.nombre}</option>
        ))}
      </select>
      <select
        data-testid="select-fabrica"
        aria-label="Fábrica"
        className={`order-3 w-full ${sel}`}
        value={p.fabrica}
        onChange={(e) => p.onFabrica(e.target.value)}
      >
        <option value="todas">Todas las fábricas</option>
        {p.fabricas.map((f) => (
          <option key={f.id} value={f.id}>{f.nombre}</option>
        ))}
      </select>
      <button
        data-testid="btn-play"
        data-estado={p.isPlaying ? 'playing' : 'paused'}
        aria-label={p.isPlaying ? 'Pausa' : 'Reproducir'}
        className={`order-4 flex h-8 w-10 shrink-0 items-center justify-center ${btn} !px-0`}
        onClick={p.onTogglePlay}
      >
        {p.isPlaying ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <div className="order-5 flex shrink-0 gap-1">
        {SPEEDS.map((s) => (
          <button
            key={s}
            data-testid={`velocidad-${s}`}
            aria-pressed={p.speed === s}
            className={`${btn} ${p.speed === s ? '!border-[#38BDF8] !text-[#38BDF8]' : ''}`}
            onClick={() => p.onSpeed(s)}
          >
            {s}x
          </button>
        ))}
      </div>
      <input
        data-testid="scrubber"
        type="range"
        aria-label="Tiempo"
        min={0}
        max={p.durationMs}
        step={1}
        value={Math.round(p.timeMs)}
        onChange={(e) => p.onScrub(Number(e.target.value))}
        className="order-7 w-full min-w-[120px] xl:order-6 xl:w-auto xl:flex-1"
      />
      <span
        data-testid="reloj"
        className="order-6 shrink-0 whitespace-nowrap font-mono text-sm xl:order-7"
      >
        {formatClock(p.timeMs)}
      </span>
      <div className="order-8 flex w-full flex-wrap gap-2 xl:w-auto xl:shrink-0 xl:flex-nowrap">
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
            e.target.value = '';
            if (f) p.onFile(f);
          }}
        />
        <button data-testid="copiar-enlace" className={btn} onClick={p.onCopyLink}>
          Copiar enlace
        </button>
        <button data-testid="descargar-recibo" className={btn} onClick={p.onReceipt}>
          Recibo PNG
        </button>
      </div>
    </header>
  );
}
