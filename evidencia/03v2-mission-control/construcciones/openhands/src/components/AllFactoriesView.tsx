import type { FactoryReplay } from '../types/replay';
import { computeAll, formatUsd, TYPE_COLORS } from '../utils/replayEngine';

interface Props {
  replays: FactoryReplay[];
  timeMs: number;
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

export default function AllFactoriesView({ replays, timeMs, durationMs, onOpen }: Props) {
  const all = computeAll(replays, timeMs);
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-3">
        {all.map(({ replay: r, view: v }) => {
          const etapa = r.factory.etapas.find((s) => s.id === v.activeStage);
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
              className="panel cursor-pointer p-3 hover:border-[#38BDF8]"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-semibold">{r.factory.nombre}</span>
                <span className="font-mono text-xs text-[#94A3B8] wrap-any">
                  {r.factory.cliente} · {r.factory.modelo}
                </span>
                <span className="text-xs text-[#38BDF8] wrap-any">{etapa ? etapa.label : ''}</span>
                {v.terminada && <span className="text-xs font-semibold text-[#10B981]">✓ terminó</span>}
                <span className="ml-auto font-mono text-xs text-[#94A3B8]">{v.progreso}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded bg-[#1E293B]">
                <div className="h-full bg-[#38BDF8]" style={{ width: `${v.progreso}%` }} />
              </div>
              <div className="relative mt-2 h-4 overflow-hidden rounded bg-[#050507]">
                {v.visible.map((e) => (
                  <span
                    key={e.id}
                    className="absolute top-0 h-full w-px"
                    style={{
                      left: `${Math.min(100, (e.tMs / durationMs) * 100)}%`,
                      background: TYPE_COLORS[e.tipo] ?? '#94A3B8',
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-[#94A3B8]">
              {['Fábrica', 'Minutos', 'Tokens', 'USD', 'Curva de fallos', 'Rechazos visuales', 'Resultado'].map((h) => (
                <th key={h} className="whitespace-nowrap border-b border-[#1E293B] px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {all.map(({ replay: r }) => (
              <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-b border-[#1E293B] last:border-0">
                <td data-col="fabrica" className="px-3 py-2 font-sans">{r.factory.nombre}</td>
                <td data-col="minutos" className="px-3 py-2">{String(r.resultado.minutos)}</td>
                <td data-col="tokens" className="px-3 py-2">{String(r.resultado.tokens)}</td>
                <td data-col="usd" className="px-3 py-2">{formatUsd(r.resultado.usd)}</td>
                <td data-col="curva" className="whitespace-nowrap px-3 py-2">{(r.resultado.curva ?? []).join(' → ')}</td>
                <td data-col="rechazos" className="px-3 py-2">{String(r.resultado.rechazosVisuales)}</td>
                <td data-col="resultado" className="whitespace-nowrap px-3 py-2 font-sans">
                  {r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
