import type { FactoryReplay } from '../types/replay';
import { EVENT_COLORS, formatClock, formatCurve, formatUsd, type ReplayView } from '../utils/replayEngine';

interface Props {
  items: { replay: FactoryReplay; view: ReplayView }[];
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

export default function AllFactoriesView({ items, durationMs, onOpen }: Props) {
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {items.map(({ replay: r, view: v }) => {
          const stage = r.factory.etapas.find((s) => s.id === v.activeStage);
          return (
            <div
              key={replayKey(r)}
              role="button"
              tabIndex={0}
              data-testid={`carril-${r.factory.id}`}
              data-etapa={v.activeStage ?? ''}
              data-progreso={v.progreso}
              data-terminada={v.terminada ? 'true' : 'false'}
              onClick={() => onOpen(r.factory.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r.factory.id); } }}
              className="panel cursor-pointer p-3 hover:border-sky-500"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold">{r.factory.nombre}</span>
                <span className="mono text-xs text-slate-400">{r.factory.cliente} · {r.factory.modelo}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-sm">
                <span className="text-slate-300">{stage ? stage.label : ''}</span>
                {v.terminada && <span className="text-emerald-400">✓ terminó</span>}
              </div>
              <div className="mt-2 h-2 w-full rounded bg-slate-800">
                <div className="h-2 rounded bg-sky-500" style={{ width: `${v.progreso}%` }} />
              </div>
              <svg className="mt-2 block h-5 w-full" viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="0" width="1000" height="20" fill="#0B0D12" />
                {v.visible.map((e) => (
                  <rect key={e.id} x={(e.tMs / durationMs) * 1000} y="2" width="3" height="16" fill={EVENT_COLORS[e.tipo] ?? '#94A3B8'} />
                ))}
              </svg>
            </div>
          );
        })}
      </div>
      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-borde text-slate-400">
              <th className="p-2">Fábrica</th>
              <th className="p-2">Minutos</th>
              <th className="p-2">Tokens</th>
              <th className="p-2">USD</th>
              <th className="p-2">Curva de fallos</th>
              <th className="p-2">Rechazos visuales</th>
              <th className="p-2">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ replay: r }) => (
              <tr key={replayKey(r)} data-testid={`fila-${r.factory.id}`} className="border-b border-borde last:border-0">
                <td className="p-2">{r.factory.nombre}</td>
                <td data-col="minutos" className="mono p-2">{String(r.resultado.minutos)}</td>
                <td data-col="tokens" className="mono p-2">{String(r.resultado.tokens)}</td>
                <td data-col="usd" className="mono p-2">{r.resultado.usd === null ? 'sin precio' : formatUsd(r.resultado.usd)}</td>
                <td data-col="curva" className="mono p-2">{formatCurve(r.resultado.curva)}</td>
                <td data-col="rechazos" className="mono p-2">{String(r.resultado.rechazosVisuales)}</td>
                <td data-col="resultado" className="p-2">{r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span className="sr-only">{formatClock(durationMs)}</span>
    </div>
  );
}

function replayKey(r: FactoryReplay) { return r.prd.id + '/' + r.factory.id; }
