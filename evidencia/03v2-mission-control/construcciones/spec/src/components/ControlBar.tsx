import type { FactoryReplay } from '../types/replay';
import { SPEEDS, formatClock, type PrdInfo, type Speed } from '../utils/replayEngine';

interface Props {
  prds: PrdInfo[];
  prdId: string;
  fabrica: string;
  factories: FactoryReplay[];
  isPlaying: boolean;
  speed: Speed;
  timeMs: number;
  durationMs: number;
  onPrd: (id: string) => void;
  onFabrica: (id: string) => void;
  onTogglePlay: () => void;
  onSpeed: (s: Speed) => void;
  onScrub: (ms: number) => void;
  onLoadClick: () => void;
  onCopy: () => void;
  onReceipt: () => void;
}

export default function ControlBar(p: Props) {
  return (
    <header
      data-testid="barra-superior"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 md:h-16 md:flex-nowrap md:py-0"
      style={{ background: '#0F1117', borderColor: '#1E293B' }}
    >
      <h1 className="order-1 mr-1 whitespace-nowrap text-base font-semibold">Mission Control</h1>
      <select
        data-testid="select-prd"
        aria-label="PRD"
        className="ctl order-2 min-w-0 flex-1 md:w-36 md:flex-none"
        value={p.prdId}
        onChange={(e) => p.onPrd(e.target.value)}
      >
        {p.prds.map((x) => (
          <option key={x.id} value={x.id}>{x.nombre}</option>
        ))}
      </select>
      <select
        data-testid="select-fabrica"
        aria-label="Fábrica"
        className="ctl order-3 w-full min-w-0 md:w-36"
        value={p.fabrica}
        onChange={(e) => p.onFabrica(e.target.value)}
      >
        <option value="todas">Todas las fábricas</option>
        {p.factories.map((r) => (
          <option key={r.factory.id} value={r.factory.id}>{r.factory.nombre}</option>
        ))}
      </select>
      <button
        type="button"
        data-testid="btn-play"
        data-estado={p.isPlaying ? 'playing' : 'paused'}
        className="ctl order-4"
        onClick={p.onTogglePlay}
      >
        {p.isPlaying ? 'Pausa' : 'Play'}
      </button>
      <div className="order-5 flex gap-1">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            data-testid={'velocidad-' + s}
            aria-pressed={p.speed === s ? 'true' : 'false'}
            className="ctl"
            onClick={() => p.onSpeed(s)}
          >
            {s}x
          </button>
        ))}
      </div>
      <input
        data-testid="scrubber"
        aria-label="Tiempo"
        type="range"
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
      <div className="order-8 flex flex-wrap gap-2">
        <button type="button" data-testid="cargar-json" className="ctl" onClick={p.onLoadClick}>Cargar JSON</button>
        <button type="button" data-testid="copiar-enlace" className="ctl" onClick={p.onCopy}>Copiar enlace</button>
        <button type="button" data-testid="descargar-recibo" className="ctl" onClick={p.onReceipt}>Recibo PNG</button>
      </div>
    </header>
  );
}
