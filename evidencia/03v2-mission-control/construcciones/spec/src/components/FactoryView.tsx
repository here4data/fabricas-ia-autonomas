import { KIND_COLORS, fmtUsd, formatClock, type ReplayView } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

interface Props {
  view: ReplayView;
  timeMs: number;
}

function Kpi({ id, label, value, shown }: { id: string; label: string; value: number | string; shown: string }) {
  return (
    <div className="panel p-3">
      <div className="text-xs" style={{ color: '#94A3B8' }}>{label}</div>
      <div data-testid={id} data-valor={value} className="mono wrap text-lg">{shown}</div>
    </div>
  );
}

export default function FactoryView({ view }: Props) {
  const r = view.replay;
  const l = view.latest;
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-3">
      <div className="panel p-3">
        <div className="font-semibold">{r.factory.nombre}</div>
        <div className="mono wrap text-xs" style={{ color: '#94A3B8' }}>{r.factory.cliente} · {r.factory.modelo}</div>
      </div>

      <div className="panel p-3">
        <StagePipeline etapas={r.factory.etapas} counts={view.stageCounts} status={view.stageStatus} />
      </div>

      <div className="panel flex flex-col gap-2 p-3">
        <h2 className="text-sm font-semibold" style={{ color: '#94A3B8' }}>Paso actual</h2>
        <div data-testid="paso-resumen" className="wrap">{l?.summary ?? ''}</div>
        <div data-testid="paso-actor" className="mono wrap text-sm" style={{ color: '#38BDF8' }}>{l?.actor ?? ''}</div>
        <div data-testid="paso-archivo" className="mono wrap text-sm" style={{ color: '#10B981' }}>{l?.filePath ?? ''}</div>
        <div
          data-testid="paso-comando"
          className="mono wrap max-h-40 overflow-auto rounded p-2 text-sm"
          style={{ background: '#0B0D12', color: '#A78BFA' }}
        >
          {l?.command ?? ''}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <Kpi id="kpi-tokens" label="Tokens" value={view.tokens} shown={String(view.tokens)} />
        <Kpi id="kpi-usd" label="USD" value={fmtUsd(view.usd)} shown={fmtUsd(view.usd)} />
        <Kpi id="kpi-archivos" label="Archivos" value={view.archivos} shown={String(view.archivos)} />
        <Kpi id="kpi-reparaciones" label="Reparaciones" value={view.reparaciones} shown={String(view.reparaciones)} />
        <Kpi id="kpi-fallos" label="Fallos de suite" value={view.fallosSuite} shown={String(view.fallosSuite)} />
        <Kpi id="kpi-rechazos" label="Rechazos visuales" value={view.rechazosVisuales} shown={String(view.rechazosVisuales)} />
      </div>

      <div className="panel p-3">
        <h2 className="mb-2 text-sm font-semibold" style={{ color: '#94A3B8' }}>Resultado final</h2>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <span className="mono wrap">Curva de fallos: {(r.resultado.curva ?? []).join(' → ')}</span>
          <span className="mono">Minutos de construcción: {String(r.resultado.minutos)}</span>
          <span data-testid="resultado" className="font-semibold" style={{ color: r.resultado.aceptada ? '#10B981' : '#F43F5E' }}>
            {r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}
          </span>
        </div>
      </div>

      <div className="panel p-3">
        <h2 className="mb-2 text-sm font-semibold" style={{ color: '#94A3B8' }}>Log de eventos</h2>
        <ul data-testid="log-eventos" className="m-0 flex list-none flex-col gap-1 p-0">
          {view.log.map((e) => (
            <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="mono" style={{ color: '#94A3B8' }}>{formatClock(e.tMs)}</span>
              <span
                className="mono rounded px-1.5 text-xs"
                style={{ background: KIND_COLORS[e.tipo] + '33', color: KIND_COLORS[e.tipo] }}
              >
                {e.tipo}
              </span>
              <span className="wrap min-w-0 flex-1">{e.summary}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
