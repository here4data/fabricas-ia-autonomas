import type { FactoryReplay } from '../types/replay';
import { colorOf, computeView, formatClock } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

interface Props {
  replay: FactoryReplay;
  timeMs: number;
}

export default function FactoryView({ replay: r, timeMs }: Props) {
  const v = computeView(r, timeMs);
  const l = v.latest;
  const res = r.resultado;
  const kpis: [string, string, string | number][] = [
    ['kpi-tokens', 'Tokens', String(Math.round(v.tokens))],
    ['kpi-usd', 'USD', v.usd.toFixed(2)],
    ['kpi-archivos', 'Archivos', v.archivos],
    ['kpi-reparaciones', 'Reparaciones', v.reparaciones],
    ['kpi-fallos', 'Fallos de suite', v.fallosSuite],
    ['kpi-rechazos', 'Rechazos visuales', v.rechazosVisuales],
  ];
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4">
      <div className="panel p-3">
        <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
          <h2 className="m-0 text-lg font-bold">{r.factory.nombre}</h2>
          <span className="mono wrap-any text-xs text-slate-400">
            {r.factory.cliente} · {r.factory.modelo}
          </span>
        </div>
        <StagePipeline etapas={r.factory.etapas} counts={v.stageCounts} status={v.stageStatus} />
      </div>

      <div className="panel p-3">
        <h3 className="m-0 mb-2 text-sm font-semibold text-slate-400">Paso actual</h3>
        <div className="grid gap-2 text-sm">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-500">Resumen</span>
            <div data-testid="paso-resumen" className="wrap-any min-h-[1.25rem]">{l?.summary ?? ''}</div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-500">Actor</span>
            <div data-testid="paso-actor" className="mono wrap-any min-h-[1.25rem]">{l?.actor ?? ''}</div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-500">Archivo</span>
            <div data-testid="paso-archivo" className="mono wrap-any min-h-[1.25rem]">{l?.filePath ?? ''}</div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-500">Comando</span>
            <div data-testid="paso-comando" className="mono wrap-any max-h-40 min-h-[1.25rem] overflow-auto rounded bg-[#050507] p-1">{l?.command ?? ''}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {kpis.map(([id, label, val]) => (
          <div key={id} data-testid={id} data-valor={val} className="panel p-3">
            <div className="text-xs text-slate-400">{label}</div>
            <div className="mono text-lg">{val}</div>
          </div>
        ))}
      </div>

      <div className="panel p-3">
        <h3 className="m-0 mb-2 text-sm font-semibold text-slate-400">Resultado final</h3>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <span className="mono wrap-any">Curva de fallos: {(Array.isArray(res.curva) ? res.curva : []).join(' → ')}</span>
          <span className="mono">Minutos de construcción: {String(res.minutos)}</span>
          <span data-testid="resultado" className={res.aceptada ? 'text-emerald-400' : 'text-rose-400'}>
            {res.aceptada ? 'Aceptada' : 'No aceptada'}
          </span>
        </div>
      </div>

      <div className="panel p-3">
        <h3 className="m-0 mb-2 text-sm font-semibold text-slate-400">Log de eventos</h3>
        <ul data-testid="log-eventos" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {v.log.map((e) => (
            <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex flex-wrap items-start gap-2">
              <span className="mono text-xs text-slate-400">{formatClock(e.tMs)}</span>
              <span
                className="mono rounded px-1.5 text-xs font-bold text-[#050507]"
                style={{ background: colorOf(e.tipo) }}
              >
                {e.tipo}
              </span>
              <span className="wrap-any min-w-0 flex-1">{e.summary}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
