import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatClock } from '../utils/replayEngine';

interface Props {
  prds: { id: string; nombre: string }[];
  prdId: string;
  fabricas: { id: string; nombre: string }[];
  fabrica: string;
  isPlaying: boolean;
  speed: number;
  timeMs: number;
  durationMs: number;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onTogglePlay: () => void;
  onSpeed: (s: 1 | 2 | 5 | 10) => void;
  onScrub: (ms: number) => void;
  onFile: (file: File) => void;
  onCopy: () => void;
  onReceipt: () => void;
}

const btn = 'whitespace-nowrap rounded border border-[#1E293B] bg-[#0F1117] px-3 py-1.5 text-sm hover:bg-[#1E293B]';
const sel = 'rounded border border-[#1E293B] bg-[#0F1117] px-2 py-1.5 text-sm text-[#E2E8F0]';

export default function ControlBar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-col gap-2 border-b border-[#1E293B] bg-[#0F1117] px-3 py-2 md:h-16 md:flex-row md:items-center md:gap-4 md:py-0"
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex items-center gap-2">
          <h1 className="whitespace-nowrap text-base font-bold">Mission Control</h1>
          <select
            data-testid="select-prd"
            className={sel + ' min-w-0 flex-1 md:w-36 md:flex-none'}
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
          className={sel + ' w-full md:w-36'}
          value={p.fabrica}
          onChange={(e) => p.onFabrica(e.target.value)}
        >
          <option value="todas">Todas las fábricas</option>
          {p.fabricas.map((f) => (
            <option key={f.id} value={f.id}>{f.nombre}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 md:flex-1 md:flex-nowrap md:justify-center">
        <button
          data-testid="btn-play"
          data-estado={p.isPlaying ? 'playing' : 'paused'}
          aria-label={p.isPlaying ? 'Pausar' : 'Reproducir'}
          className={btn}
          onClick={p.onTogglePlay}
        >
          {p.isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        {([1, 2, 5, 10] as const).map((s) => (
          <button
            key={s}
            data-testid={`velocidad-${s}`}
            aria-pressed={p.speed === s ? 'true' : 'false'}
            className={btn + (p.speed === s ? ' !border-[#38BDF8] !text-[#38BDF8]' : '')}
            onClick={() => p.onSpeed(s)}
          >
            {s}x
          </button>
        ))}
        <input
          data-testid="scrubber"
          type="range"
          min={0}
          max={p.durationMs}
          step={1}
          value={Math.round(p.timeMs)}
          onChange={(e) => p.onScrub(Number(e.target.value))}
          className="order-last w-full basis-full md:order-none md:w-auto md:min-w-[120px] md:max-w-xs md:flex-1 md:basis-auto"
        />
        <span data-testid="reloj" className="mono whitespace-nowrap text-sm">{formatClock(p.timeMs)}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button data-testid="cargar-json" className={btn} onClick={() => fileRef.current?.click()}>Cargar JSON</button>
        <input
          ref={fileRef}
          data-testid="input-json"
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
