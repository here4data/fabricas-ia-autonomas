import type { FactoryReplay } from '../types/replay';
import { computeView, formatClock, TYPE_COLORS } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

interface Props { replay: FactoryReplay; timeMs: number; }

function Kpi({ id, label, valor, texto }: { id: string; label: string; valor: string; texto?: string }) {
  return (
    <div data-testid={id} data-valor={valor} className="panel p-3">
      <div className="text-xs text-[#94A3B8]">{label}</div>
      <div className="font-mono text-lg">{texto ?? valor}</div>
    </div>
  );
}

export default function FactoryView({ replay: r, timeMs }: Props) {
  const v = computeView(r, timeMs);
  const l = v.latest;
  const box = 'wrap-any whitespace-pre-wrap font-mono text-sm min-h-[1.25rem] max-h-40 overflow-auto';
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4 p-4">
      <div className="panel p-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-lg font-semibold">{r.factory.nombre}</h2>
          <span className="font-mono text-xs text-[#94A3B8] wrap-any">{r.factory.cliente} · {r.factory.modelo}</span>
          {v.terminada && <span className="text-xs font-semibold text-[#10B981]">✓ terminó</span>}
        </div>
      </div>

      <div className="panel p-3">
        <StagePipeline etapas={r.factory.etapas} status={v.stageStatus} counts={v.stageCounts} />
      </div>

      <div className="panel flex flex-col gap-2 p-3">
        <h3 className="text-sm font-semibold text-[#94A3B8]">Paso actual</h3>
        <div className="text-xs text-[#64748B]">Resumen</div>
        <div data-testid="paso-resumen" className={box}>{l ? l.summary : ''}</div>
        <div className="text-xs text-[#64748B]">Actor</div>
        <div data-testid="paso-actor" className={box}>{l ? l.actor : ''}</div>
        <div className="text-xs text-[#64748B]">Archivo</div>
        <div data-testid="paso-archivo" className={box}>{l?.filePath ?? ''}</div>
        <div className="text-xs text-[#64748B]">Comando</div>
        <div data-testid="paso-comando" className={box}>{l?.command ?? ''}</div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi id="kpi-tokens" label="Tokens" valor={String(v.tokens)} />
        <Kpi id="kpi-usd" label="USD" valor={v.usd.toFixed(2)} />
        <Kpi id="kpi-archivos" label="Archivos" valor={String(v.archivos)} />
        <Kpi id="kpi-reparaciones" label="Reparaciones" valor={String(v.reparaciones)} />
        <Kpi id="kpi-fallos" label="Fallos de suite" valor={String(v.fallosSuite)} />
        <Kpi id="kpi-rechazos" label="Rechazos visuales" valor={String(v.rechazosVisuales)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="panel p-3">
          <h3 className="mb-2 text-sm font-semibold text-[#94A3B8]">Log de eventos</h3>
          <ul data-testid="log-eventos" className="flex flex-col gap-1">
            {v.log.map((e) => (
              <li
                key={e.id}
                data-testid="evento"
                data-evento-id={e.id}
                className="flex items-start gap-2 text-sm"
              >
                <span className="shrink-0 font-mono text-xs text-[#94A3B8]">{formatClock(e.tMs)}</span>
                <span
                  className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#050507]"
                  style={{ background: TYPE_COLORS[e.tipo] ?? '#94A3B8' }}
                >
                  {e.tipo}
                </span>
                <span className="wrap-any min-w-0">{e.summary}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel flex h-fit flex-col gap-2 p-3">
          <h3 className="text-sm font-semibold text-[#94A3B8]">Resultado final</h3>
          <div className="text-xs text-[#64748B]">Curva de fallos</div>
          <div className="font-mono text-sm">{(r.resultado.curva ?? []).join(' → ')}</div>
          <div className="text-xs text-[#64748B]">Minutos de construcción</div>
          <div className="font-mono text-sm">{String(r.resultado.minutos)}</div>
          <div
            data-testid="resultado"
            className={`text-base font-semibold ${r.resultado.aceptada ? 'text-[#10B981]' : 'text-[#F43F5E]'}`}
          >
            {r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}
          </div>
        </div>
      </div>
    </div>
  );
}
