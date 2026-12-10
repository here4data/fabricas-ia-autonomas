import type { FactoryReplay } from '../types/replay';
import { computeView, formatClock, TYPE_COLORS } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

export default function FactoryView({
  replay,
  timeMs,
  mobile,
}: {
  replay: FactoryReplay;
  timeMs: number;
  mobile: boolean;
}) {
  const v = computeView(replay, timeMs);
  const l = v.latest;
  const res = replay.resultado;
  const kpis: [string, string, string, string][] = [
    ['kpi-tokens', 'Tokens', String(Math.round(v.tokens)), String(Math.round(v.tokens))],
    ['kpi-usd', 'USD', v.usd.toFixed(2), v.usd.toFixed(2)],
    ['kpi-archivos', 'Archivos', String(v.archivos), String(v.archivos)],
    ['kpi-reparaciones', 'Reparaciones', String(v.reparaciones), String(v.reparaciones)],
    ['kpi-fallos', 'Fallos de suite', String(v.fallosSuite), String(v.fallosSuite)],
    ['kpi-rechazos', 'Rechazos visuales', String(v.rechazosVisuales), String(v.rechazosVisuales)],
  ];

  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4">
      <div className="panel p-3">
        <div className="mb-2 flex flex-wrap items-baseline gap-x-4">
          <h2 className="text-lg font-semibold">{replay.factory.nombre}</h2>
          <span className="mono wrap-any text-xs text-slate-400">
            {replay.factory.cliente} · {replay.factory.modelo}
          </span>
        </div>
        <StagePipeline replay={replay} view={v} mobile={mobile} />
      </div>

      <div className="panel p-3">
        <div className="mb-2 text-xs uppercase tracking-wide text-slate-400">Paso actual</div>
        <div data-testid="paso-resumen" className="wrap-any text-sm">
          {l?.summary ?? ''}
        </div>
        <div data-testid="paso-actor" className="mono wrap-any mt-1 text-xs text-slate-400">
          {l?.actor ?? ''}
        </div>
        <div data-testid="paso-archivo" className="mono wrap-any mt-1 text-xs text-emerald-400">
          {l?.filePath ?? ''}
        </div>
        <div
          data-testid="paso-comando"
          className="mono wrap-any mt-1 max-h-32 overflow-auto rounded bg-[#050507] text-xs text-violet-300"
        >
          {l?.command ?? ''}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {kpis.map(([id, label, text, valor]) => (
          <div key={id} className="panel p-3">
            <div className="text-xs text-slate-400">{label}</div>
            <div data-testid={id} data-valor={valor} className="mono wrap-any text-lg">
              {text}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
        <div className="panel p-3">
          <div className="mb-2 text-xs uppercase tracking-wide text-slate-400">Log de eventos</div>
          <ul data-testid="log-eventos" className="flex max-h-[480px] flex-col gap-1 overflow-y-auto">
            {v.log.map((e) => (
              <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex items-start gap-2 text-sm">
                <span className="mono shrink-0 text-xs text-slate-400">{formatClock(e.tMs)}</span>
                <span
                  className="mono shrink-0 rounded px-1.5 text-xs text-black"
                  style={{ background: TYPE_COLORS[e.tipo] ?? '#94A3B8' }}
                >
                  {e.tipo}
                </span>
                <span className="wrap-any min-w-0">{e.summary}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel h-fit p-3">
          <div className="mb-2 text-xs uppercase tracking-wide text-slate-400">Resultado final</div>
          <div className="mono mb-1 text-sm">Curva de fallos: {(res.curva ?? []).join(' → ')}</div>
          <div className="mono mb-1 text-sm">Minutos de construcción: {String(res.minutos)}</div>
          <div data-testid="resultado" className="text-lg font-semibold">
            {res.aceptada ? 'Aceptada' : 'No aceptada'}
          </div>
        </div>
      </div>
    </div>
  );
}
