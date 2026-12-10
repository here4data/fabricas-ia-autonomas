import type { FactoryReplay } from '../types/replay';
import { EVENT_COLORS, computeAll, fmtUsd } from '../utils/replayEngine';

interface Props {
  replays: FactoryReplay[];
  t: number;
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

const COLS = ['Fábrica', 'Minutos', 'Tokens', 'USD', 'Curva de fallos', 'Rechazos visuales', 'Resultado'];

export default function AllFactoriesView({ replays, t, durationMs, onOpen }: Props) {
  const items = computeAll(replays, t);
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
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
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r.factory.id); } }}
              className="panel flex cursor-pointer flex-col gap-2 p-3 hover:border-[#38BDF8]"
            >
              <div className="font-bold wrapany">{r.factory.nombre}</div>
              <div className="mono text-xs text-[#94A3B8] wrapany">{r.factory.cliente} · {r.factory.modelo}</div>
              <div className="min-h-[1.25rem] text-sm text-[#F59E0B] wrapany">{stage ? stage.label : ''}</div>
              <div className="h-2 w-full overflow-hidden rounded bg-[#1E293B]">
                <div className="h-full bg-[#38BDF8]" style={{ width: `${v.progreso}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="mono">{v.progreso}%</span>
                {v.terminada && <span className="text-[#10B981]">✓ terminó</span>}
              </div>
              <div className="relative h-4 w-full rounded bg-[#050507]">
                {v.visible.map((e) => (
                  <span
                    key={e.id}
                    className="absolute top-0 h-full"
                    style={{
                      left: `${Math.min(100, (e.tMs / durationMs) * 100)}%`,
                      width: 2,
                      background: EVENT_COLORS[e.tipo],
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-[#1E293B] text-[#94A3B8]">
              {COLS.map((c) => (
                <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(({ replay: r }) => (
              <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-b border-[#1E293B] last:border-0">
                <td className="whitespace-nowrap px-3 py-2">{r.factory.nombre}</td>
                <td data-col="minutos" className="mono px-3 py-2">{String(r.resultado.minutos)}</td>
                <td data-col="tokens" className="mono px-3 py-2">{String(r.resultado.tokens)}</td>
                <td data-col="usd" className="mono px-3 py-2">{fmtUsd(r.resultado.usd)}</td>
                <td data-col="curva" className="mono whitespace-nowrap px-3 py-2">{r.resultado.curva.join(' → ')}</td>
                <td data-col="rechazos" className="mono px-3 py-2">{String(r.resultado.rechazosVisuales)}</td>
                <td data-col="resultado" className="whitespace-nowrap px-3 py-2">{r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
