import { Download, Link2, Pause, Play, Upload } from 'lucide-react';
import type { FactoryReplay } from '../types/replay';
import { SPEEDS, type Speed, clock, sortReplays } from '../utils/replayEngine';

interface Props {
  prds: { id: string; nombre: string }[]; prdId: string; onPrd: (id: string) => void;
  replays: FactoryReplay[]; fabrica: string; onFabrica: (id: string) => void;
  playing: boolean; onPlay: () => void; speed: Speed; onSpeed: (s: Speed) => void;
  timeMs: number; durationMs: number; onSeek: (t: number) => void;
  onLoad: () => void; onCopy: () => void; onReceipt: () => void;
}

const btn = 'h-9 px-3 rounded border border-[#1E293B] bg-[#0F1117] text-sm hover:border-[#38BDF8] whitespace-nowrap';

export default function ControlBar(p: Props) {
  return (
    <header data-testid="barra-superior"
      className="flex flex-col gap-2 p-2 border-b border-[#1E293B] bg-[#0F1117] md:flex-row md:items-center md:h-16 md:py-0 md:px-4 md:gap-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-center min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold whitespace-nowrap">Mission Control</span>
          <select data-testid="select-prd" value={p.prdId} onChange={(e) => p.onPrd(e.target.value)}
            className="h-9 min-w-0 flex-1 md:flex-none md:w-48 rounded bg-[#050507] border border-[#1E293B] px-2 text-sm">
            {p.prds.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </div>
        <select data-testid="select-fabrica" value={p.fabrica} onChange={(e) => p.onFabrica(e.target.value)}
          className="h-9 w-full md:w-44 rounded bg-[#050507] border border-[#1E293B] px-2 text-sm">
          <option value="todas">Todas las fábricas</option>
          {sortReplays(p.replays).map((r) => <option key={r.factory.id} value={r.factory.id}>{r.factory.nombre}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:flex-1 md:justify-center">
        <div className="flex items-center gap-1">
          <button data-testid="btn-play" data-estado={p.playing ? 'playing' : 'paused'} onClick={p.onPlay}
            aria-label={p.playing ? 'Pausa' : 'Play'} className="h-9 w-9 flex items-center justify-center rounded border border-[#1E293B] hover:border-[#38BDF8]">
            {p.playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          {SPEEDS.map((s) => (
            <button key={s} data-testid={`velocidad-${s}`} aria-pressed={p.speed === s} onClick={() => p.onSpeed(s)}
              className={`h-9 px-2 rounded border font-mono text-xs ${p.speed === s ? 'border-[#38BDF8] text-[#38BDF8]' : 'border-[#1E293B]'}`}>
              {s}x
            </button>
          ))}
          <span data-testid="reloj" className="ml-2 font-mono text-sm tabular-nums">{clock(p.timeMs)}</span>
        </div>
        <input data-testid="scrubber" type="range" min={0} max={p.durationMs} step={1} value={Math.round(p.timeMs)}
          onChange={(e) => p.onSeek(Number(e.target.value))} className="w-full md:w-40 accent-[#38BDF8]" aria-label="Tiempo" />
      </div>
      <div className="flex items-center gap-2 flex-wrap md:flex-nowrap md:shrink-0">
        <button data-testid="cargar-json" onClick={p.onLoad} className={btn}><Upload size={14} className="inline mr-1" />Cargar JSON</button>
        <button data-testid="copiar-enlace" onClick={p.onCopy} className={btn}><Link2 size={14} className="inline mr-1" />Copiar enlace</button>
        <button data-testid="descargar-recibo" onClick={p.onReceipt} className={btn}><Download size={14} className="inline mr-1" />Recibo PNG</button>
      </div>
    </header>
  );
}
