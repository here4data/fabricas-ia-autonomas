import { colorOf } from '../colors';
import type { FactoryReplay, ReplayView } from '../types/replay';
import { formatClock } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

interface Props {
  replay: FactoryReplay;
  view: ReplayView;
}

const panel = 'rounded border border-[#1E293B] bg-[#0F1117] p-3';
const wrapAny = '[overflow-wrap:anywhere]';

export default function FactoryView({ replay: r, view: v }: Props) {
  const l = v.latest;
  const kpis: [string, string, string | number][] = [
    ['kpi-tokens', 'Tokens', String(Math.round(v.tokens))],
    ['kpi-usd', 'USD', v.usd.toFixed(2)],
    ['kpi-archivos', 'Archivos', v.archivos],
    ['kpi-reparaciones', 'Reparaciones', v.reparaciones],
    ['kpi-fallos', 'Fallos de suite', v.fallosSuite],
    ['kpi-rechazos', 'Rechazos visuales', v.rechazosVisuales],
  ];
  const res = r.resultado;
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4">
      <div className={panel}>
        <h2 className="mb-1 text-lg font-semibold">{r.factory.nombre}</h2>
        <p className="mb-3 font-mono text-xs text-slate-400">
          {r.factory.cliente} · {r.factory.modelo}
        </p>
        <StagePipeline etapas={r.factory.etapas} counts={v.stageCounts} status={v.stageStatus} />
      </div>

      <div className={panel}>
        <h3 className="mb-2 text-sm font-semibold text-slate-400">Paso actual</h3>
        <dl className="grid grid-cols-1 gap-2 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Resumen</dt>
            <dd data-testid="paso-resumen" className={wrapAny}>{l?.summary ?? ''}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Actor</dt>
            <dd data-testid="paso-actor" className={'font-mono ' + wrapAny}>{l?.actor ?? ''}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Archivo</dt>
            <dd data-testid="paso-archivo" className={'font-mono ' + wrapAny}>{l?.filePath ?? ''}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Comando</dt>
            <dd
              data-testid="paso-comando"
              className={'max-h-40 overflow-auto whitespace-pre-wrap rounded bg-[#050507] p-2 font-mono ' + wrapAny}
            >
              {l?.command ?? ''}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
        {kpis.map(([id, label, val]) => (
          <div key={id} data-testid={id} data-valor={val} className={panel}>
            <div className="text-xs text-slate-400">{label}</div>
            <div className="font-mono text-lg">{val}</div>
          </div>
        ))}
      </div>

      <div className={panel}>
        <h3 className="mb-2 text-sm font-semibold text-slate-400">Resultado final</h3>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <span data-testid="resultado" className={res.aceptada ? 'text-[#10B981]' : 'text-[#F43F5E]'}>
            {res.aceptada ? 'Aceptada' : 'No aceptada'}
          </span>
          <span className="font-mono">Curva de fallos: {res.curva.join(' → ')}</span>
          <span className="font-mono">Minutos de construcción: {String(res.minutos)}</span>
        </div>
      </div>

      <div className={panel}>
        <h3 className="mb-2 text-sm font-semibold text-slate-400">Log de eventos</h3>
        <ul data-testid="log-eventos" className="flex max-h-[28rem] flex-col gap-1 overflow-auto text-sm">
          {v.log.map((e) => (
            <li
              key={e.id}
              data-testid="evento"
              data-evento-id={e.id}
              className="flex items-start gap-2 border-b border-[#1E293B] py-1 last:border-0"
            >
              <span className="shrink-0 font-mono text-xs text-slate-400">{formatClock(e.tMs)}</span>
              <span
                className="shrink-0 rounded px-1.5 font-mono text-xs text-[#050507]"
                style={{ background: colorOf(e.tipo) }}
              >
                {e.tipo}
              </span>
              <span className={'min-w-0 flex-1 ' + wrapAny}>{e.summary}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
