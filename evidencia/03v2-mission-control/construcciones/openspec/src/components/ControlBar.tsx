import { formatClock, SPEEDS } from '../utils/replayEngine';
import type { Speed } from '../utils/replayEngine';

interface Props {
  prds: { id: string; nombre: string }[];
  prdId: string;
  fabrica: string;
  factories: { id: string; nombre: string }[];
  isPlaying: boolean;
  speed: Speed;
  timeMs: number;
  durationMs: number;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onTogglePlay: () => void;
  onSpeed: (s: Speed) => void;
  onSeek: (t: number) => void;
  onLoad: (files: FileList | null) => void;
  onCopy: () => void;
  onReceipt: () => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

const btn =
  'shrink-0 whitespace-nowrap rounded border border-[#1E293B] bg-[#0F1117] px-3 py-1.5 text-sm hover:bg-[#1E293B]';
const sel =
  'h-9 rounded border border-[#1E293B] bg-[#0F1117] px-2 text-sm text-[#E2E8F0] w-full md:w-40';

export default function ControlBar(p: Props) {
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-col gap-2 border-b border-[#1E293B] bg-[#0F1117] px-3 py-2 md:h-16 md:flex-row md:items-center md:gap-3 md:px-4 md:py-0"
    >
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:shrink-0">
        <h1 className="shrink-0 whitespace-nowrap text-base font-semibold">Mission Control</h1>
        <select
          data-testid="select-prd"
          className={sel + ' flex-1 min-w-0 md:flex-none'}
          value={p.prdId}
          onChange={(e) => p.onPrd(e.target.value)}
          aria-label="PRD"
        >
          {p.prds.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombre}
            </option>
          ))}
        </select>
        <select
          data-testid="select-fabrica"
          className={sel + ' basis-full md:basis-auto'}
          value={p.fabrica}
          onChange={(e) => p.onFabrica(e.target.value)}
          aria-label="Fábrica"
        >
          <option value="todas">Todas las fábricas</option>
          {p.factories.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 md:contents">
        <button
          data-testid="btn-play"
          data-estado={p.isPlaying ? 'playing' : 'paused'}
          className={btn + ' w-20'}
          onClick={p.onTogglePlay}
        >
          {p.isPlaying ? 'Pausa' : 'Play'}
        </button>
        <div className="flex items-center gap-1 md:shrink-0">
          {SPEEDS.map((s) => (
            <button
              key={s}
              data-testid={`velocidad-${s}`}
              aria-pressed={p.speed === s}
              className={
                btn + ' px-2 font-mono ' + (p.speed === s ? '!bg-[#38BDF8] !text-[#050507] !border-[#38BDF8]' : '')
              }
              onClick={() => p.onSpeed(s)}
            >
              {s}x
            </button>
          ))}
        </div>
        <span data-testid="reloj" className="ml-auto shrink-0 text-center font-mono text-sm md:ml-0 md:w-16">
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
        onChange={(e) => p.onSeek(Number(e.target.value))}
        aria-label="Tiempo"
        className="w-full min-w-[120px] md:w-auto md:flex-1"
      />

      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:shrink-0">
        <button data-testid="cargar-json" className={btn} onClick={() => p.fileInputRef.current?.click()}>
          Cargar JSON
        </button>
        <input
          ref={p.fileInputRef}
          data-testid="input-json"
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            p.onLoad(e.target.files);
            e.target.value = '';
          }}
        />
        <button data-testid="copiar-enlace" className={btn} onClick={p.onCopy}>
          Copiar enlace
        </button>
        <button data-testid="descargar-recibo" className={btn} onClick={p.onReceipt}>
          Recibo PNG
        </button>
      </div>
    </header>
  );
}
