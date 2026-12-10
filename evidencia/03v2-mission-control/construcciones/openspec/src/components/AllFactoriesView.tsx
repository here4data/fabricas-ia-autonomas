import { colorOf } from '../colors';
import type { FactoryReplay, ReplayView } from '../types/replay';
import { formatUsd } from '../utils/receiptCanvas';

interface Props {
  items: { replay: FactoryReplay; view: ReplayView }[];
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

export default function AllFactoriesView({ items, durationMs, onOpen }: Props) {
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        {items.map(({ replay: r, view: v }) => {
          const stage = r.factory.etapas.find((s) => s.id === v.activeStage);
          return (
            <div
              key={r.factory.id}
              data-testid={`carril-${r.factory.id}`}
              data-etapa={v.activeStage ?? ''}
              data-progreso={v.progreso}
              data-terminada={v.terminada ? 'true' : 'false'}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(r.factory.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpen(r.factory.id);
                }
              }}
              className="cursor-pointer rounded border border-[#1E293B] bg-[#0F1117] p-3 hover:border-[#38BDF8]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="font-semibold">{r.factory.nombre}</span>{' '}
                  <span className="font-mono text-xs text-slate-400">
                    {r.factory.cliente} · {r.factory.modelo}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-300 [overflow-wrap:anywhere]">{stage ? stage.label : ''}</span>
                  {v.terminada && <span className="whitespace-nowrap text-[#10B981]">✓ terminó</span>}
                  <span className="font-mono text-slate-400">{v.progreso}%</span>
                </div>
              </div>
              <div className="mt-2 h-2 w-full rounded bg-[#1E293B]">
                <div className="h-2 rounded bg-[#38BDF8]" style={{ width: `${v.progreso}%` }} />
              </div>
              <svg className="mt-2 block h-4 w-full" aria-hidden="true">
                <rect x="0" y="0" width="100%" height="16" fill="#050507" />
                {v.visible.map((e) => (
                  <rect
                    key={e.id}
                    x={`${durationMs > 0 ? (e.tMs / durationMs) * 100 : 0}%`}
                    y="2"
                    width="2"
                    height="12"
                    fill={colorOf(e.tipo)}
                  />
                ))}
              </svg>
            </div>
          );
        })}
      </div>

      <div className="overflow-x-auto rounded border border-[#1E293B] bg-[#0F1117]">
        <table data-testid="tabla-comparativa" className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-[#1E293B] text-slate-400">
              {['Fábrica', 'Minutos', 'Tokens', 'USD', 'Curva de fallos', 'Rechazos visuales', 'Resultado'].map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(({ replay: r }) => (
              <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-b border-[#1E293B] last:border-0">
                <td data-col="fabrica" className="px-3 py-2">{r.factory.nombre}</td>
                <td data-col="minutos" className="px-3 py-2 font-mono">{String(r.resultado.minutos)}</td>
                <td data-col="tokens" className="px-3 py-2 font-mono">{String(r.resultado.tokens)}</td>
                <td data-col="usd" className="px-3 py-2 font-mono">{formatUsd(r.resultado.usd)}</td>
                <td data-col="curva" className="px-3 py-2 font-mono">{r.resultado.curva.join(' → ')}</td>
                <td data-col="rechazos" className="px-3 py-2 font-mono">{String(r.resultado.rechazosVisuales)}</td>
                <td data-col="resultado" className="px-3 py-2">{r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
