import { useEffect, useMemo, useState } from 'react';
import type { FactoryReplay } from '../types/replay';
import { EVENT_COLORS, computeView, formatClock, formatCurve, formatUsd } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

function useMobile(): boolean {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

export default function FactoryView({ replay, t }: { replay: FactoryReplay; t: number }) {
  const mobile = useMobile();
  const view = useMemo(() => computeView(replay, t), [replay, t]);
  const { latest } = view;
  const kpi = (id: string, label: string, valor: string) => (
    <div data-testid={`kpi-${id}`} data-valor={valor} className="panel p-2">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mono text-lg">{valor}</div>
    </div>
  );
  const box = 'mono min-h-[1.5rem] whitespace-pre-wrap rounded bg-black/30 px-2 py-1 text-sm';
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4">
      <div className="panel p-3">
        <h2 className="font-semibold">{replay.factory.nombre}</h2>
        <p className="mono text-xs text-slate-400">{replay.factory.cliente} · {replay.factory.modelo}</p>
      </div>
      <div className="panel p-3"><StagePipeline replay={replay} view={view} mobile={mobile} /></div>
      <div className="panel flex flex-col gap-2 p-3">
        <h3 className="text-sm text-slate-400">Paso actual</h3>
        <div data-testid="paso-resumen" className="text-sm">{latest?.summary ?? ''}</div>
        <div data-testid="paso-actor" className="mono text-sm text-sky-300">{latest?.actor ?? ''}</div>
        <div data-testid="paso-archivo" className={`${box} text-emerald-300`}>{latest?.filePath ?? ''}</div>
        <div data-testid="paso-comando" className={`${box} text-violet-300`}>{latest?.command ?? ''}</div>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
        {kpi('tokens', 'Tokens', String(Math.round(view.tokens)))}
        {kpi('usd', 'USD', formatUsd(view.usd))}
        {kpi('archivos', 'Archivos', String(view.archivos))}
        {kpi('reparaciones', 'Reparaciones', String(view.reparaciones))}
        {kpi('fallos', 'Fallos de suite', String(view.fallosSuite))}
        {kpi('rechazos', 'Rechazos visuales', String(view.rechazosVisuales))}
      </div>
      <div className="panel p-3">
        <h3 className="mb-2 text-sm text-slate-400">Log de eventos</h3>
        <ul data-testid="log-eventos" className="flex max-h-96 flex-col gap-1 overflow-y-auto">
          {view.log.map((e) => (
            <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex flex-wrap items-baseline gap-2 text-sm">
              <span className="mono text-xs text-slate-400">{formatClock(e.tMs)}</span>
              <span className="mono rounded px-1.5 text-xs text-black" style={{ background: EVENT_COLORS[e.tipo] ?? '#94A3B8' }}>{e.tipo}</span>
              <span>{e.summary}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="panel flex flex-wrap items-center gap-x-6 gap-y-1 p-3 text-sm">
        <span className="text-slate-400">Resultado final</span>
        <span className="mono">Curva {formatCurve(replay.resultado.curva)}</span>
        <span className="mono">{String(replay.resultado.minutos)} min</span>
        <span data-testid="resultado" className="font-semibold">{replay.resultado.aceptada ? 'Aceptada' : 'No aceptada'}</span>
      </div>
    </div>
  );
}
