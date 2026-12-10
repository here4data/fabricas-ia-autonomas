import type { FactoryReplay } from '../types/replay';
import { computeView, formatClock, TYPE_COLORS } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

export default function FactoryView({ replay: r, timeMs }: { replay: FactoryReplay; timeMs: number }) {
  const v = computeView(r, timeMs);
  const l = v.latest;
  const kpis: [string, string, string][] = [
    ['kpi-tokens', 'Tokens', String(Math.round(v.tokens))],
    ['kpi-usd', 'USD', v.usd.toFixed(2)],
    ['kpi-archivos', 'Archivos', String(v.archivos)],
    ['kpi-reparaciones', 'Reparaciones', String(v.reparaciones)],
    ['kpi-fallos', 'Fallos de suite', String(v.fallosSuite)],
    ['kpi-rechazos', 'Rechazos visuales', String(v.rechazosVisuales)],
  ];
  const res = r.resultado;
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4 p-3">
      <div className="panel p-3">
        <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
          <span className="text-lg font-bold">{r.factory.nombre}</span>
          <span className="font-mono text-xs text-slate-400 wrap-any">{r.factory.cliente} · {r.factory.modelo}</span>
        </div>
        <StagePipeline etapas={r.factory.etapas} view={v} />
      </div>

      <div className="panel flex flex-col gap-2 p-3 text-sm">
        <h2 className="m-0 text-xs uppercase text-slate-400">Paso actual</h2>
        <div data-testid="paso-resumen" className="wrap-any min-h-[1.25rem]">{l?.summary ?? ''}</div>
        <div data-testid="paso-actor" className="wrap-any min-h-[1.25rem] font-mono text-sky-300">{l?.actor ?? ''}</div>
        <div data-testid="paso-archivo" className="wrap-any min-h-[1.25rem] font-mono text-emerald-400">{l?.filePath ?? ''}</div>
        <div data-testid="paso-comando" className="wrap-any min-h-[1.25rem] max-h-40 overflow-auto font-mono text-violet-400">{l?.command ?? ''}</div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {kpis.map(([id, label, val]) => (
          <div key={id} className="panel p-3">
            <div className="text-xs text-slate-400">{label}</div>
            <div data-testid={id} data-valor={val} className="font-mono text-lg">{val}</div>
          </div>
        ))}
      </div>

      <div className="panel p-3 text-sm">
        <h2 className="m-0 mb-2 text-xs uppercase text-slate-400">Resultado final</h2>
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <span>Curva de fallos: <span className="font-mono">{res.curva.join(' → ')}</span></span>
          <span>Minutos de construcción: <span className="font-mono">{String(res.minutos)}</span></span>
          <span data-testid="resultado" className={res.aceptada ? 'font-bold text-emerald-400' : 'font-bold text-rose-400'}>
            {res.aceptada ? 'Aceptada' : 'No aceptada'}
          </span>
        </div>
      </div>

      <div className="panel p-3">
        <h2 className="m-0 mb-2 text-xs uppercase text-slate-400">Log de eventos</h2>
        <ul data-testid="log-eventos" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {v.log.map((e) => (
            <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex items-start gap-2">
              <span className="shrink-0 font-mono text-slate-400">{formatClock(e.tMs)}</span>
              <span
                className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] text-black"
                style={{ background: TYPE_COLORS[e.tipo] ?? '#64748B' }}
              >
                {e.tipo}
              </span>
              <span className="wrap-any min-w-0">{e.summary}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
