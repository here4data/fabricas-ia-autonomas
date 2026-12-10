import type { ChangeEvent } from 'react';

interface Props {
  prds: { id: string; nombre: string }[];
  prdId: string;
  factories: { id: string; nombre: string }[];
  fabrica: string;
  isPlaying: boolean;
  speed: 1 | 2 | 5 | 10;
  timeMs: number;
  durationMs: number;
  clock: string;
  copied: boolean;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onPlay: () => void;
  onSpeed: (s: 1 | 2 | 5 | 10) => void;
  onScrub: (ms: number) => void;
  onFile: (file: File) => void;
  onCopy: () => void;
  onReceipt: () => void;
}

const SPEEDS: (1 | 2 | 5 | 10)[] = [1, 2, 5, 10];
const btn =
  'whitespace-nowrap rounded border border-[#1E293B] bg-[#0F1117] px-3 h-9 text-sm hover:bg-[#1E293B] shrink-0';

export default function ControlBar(p: Props) {
  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) p.onFile(f);
  };
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-col gap-2 border-b border-[#1E293B] bg-[#0F1117] px-3 py-2 md:h-16 md:flex-row md:items-center md:gap-4 md:py-0"
    >
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        <h1 className="m-0 whitespace-nowrap text-base font-bold">Mission Control</h1>
        <select
          data-testid="select-prd"
          aria-label="PRD"
          value={p.prdId}
          onChange={(e) => p.onPrd(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded border border-[#1E293B] bg-[#050507] px-2 text-sm md:w-36 md:flex-none"
        >
          {p.prds.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombre}
            </option>
          ))}
        </select>
        <select
          data-testid="select-fabrica"
          aria-label="Fábrica"
          value={p.fabrica}
          onChange={(e) => p.onFabrica(e.target.value)}
          className="h-9 w-full rounded border border-[#1E293B] bg-[#050507] px-2 text-sm md:w-36"
        >
          <option value="todas">Todas las fábricas</option>
          {p.factories.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 md:min-w-0 md:flex-1 md:flex-nowrap">
        <button
          type="button"
          data-testid="btn-play"
          data-estado={p.isPlaying ? 'playing' : 'paused'}
          onClick={p.onPlay}
          className={btn}
        >
          {p.isPlaying ? 'Pausa' : 'Play'}
        </button>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            data-testid={`velocidad-${s}`}
            aria-pressed={p.speed === s ? 'true' : 'false'}
            onClick={() => p.onSpeed(s)}
            className={`${btn} mono px-2 ${p.speed === s ? '!bg-[#38BDF8] !text-[#050507]' : ''}`}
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
          aria-label="Tiempo"
          className="order-last h-6 w-full md:order-none md:w-auto md:min-w-[120px] md:flex-1"
        />
        <span data-testid="reloj" className="mono whitespace-nowrap text-sm">
          {p.clock}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        <button type="button" data-testid="cargar-json" className={btn} onClick={() => document.getElementById('input-json')?.click()}>
          Cargar JSON
        </button>
        <input id="input-json" data-testid="input-json" type="file" accept=".json,application/json" className="hidden" onChange={onInput} />
        <button type="button" data-testid="copiar-enlace" className={btn} onClick={p.onCopy}>
          {p.copied ? 'Enlace copiado' : 'Copiar enlace'}
        </button>
        <button type="button" data-testid="descargar-recibo" className={btn} onClick={p.onReceipt}>
          Recibo PNG
        </button>
      </div>
    </header>
  );
}
