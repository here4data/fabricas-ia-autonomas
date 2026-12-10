import type { EventKind, FactoryReplay } from '../types/replay';
import { computeAll, formatUsd, TYPE_COLORS } from '../utils/replayEngine';

const COLS = ['Fábrica', 'Minutos', 'Tokens', 'USD', 'Curva de fallos', 'Rechazos visuales', 'Resultado'];

export default function AllFactoriesView({
  replays,
  timeMs,
  durationMs,
  onOpen,
}: {
  replays: FactoryReplay[];
  timeMs: number;
  durationMs: number;
  onOpen: (factoryId: string) => void;
}) {
  const items = computeAll(replays, timeMs);
  const stageLabel = (r: FactoryReplay, id: string | null) =>
    id === null ? '' : (r.factory.etapas.find((s) => s.id === id)?.label ?? id);

  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        {items.map(({ replay: r, view: v }) => (
          <div
            key={r.factory.id}
            role="button"
            tabIndex={0}
            data-testid={`carril-${r.factory.id}`}
            data-etapa={v.activeStage ?? ''}
            data-progreso={v.progreso}
            data-terminada={v.terminada ? 'true' : 'false'}
            onClick={() => onOpen(r.factory.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen(r.factory.id);
              }
            }}
            className="panel cursor-pointer p-3 hover:border-[#38BDF8]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="font-semibold">{r.factory.nombre}</div>
              <div className="mono wrap-any text-xs text-slate-400">
                {r.factory.cliente} · {r.factory.modelo}
              </div>
              <div className="wrap-any text-sm text-slate-300">{stageLabel(r, v.activeStage)}</div>
              <div className="mono text-xs">
                {v.terminada ? <span className="text-emerald-400">✓ terminó</span> : `${v.progreso}%`}
              </div>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded bg-[#1E293B]">
              <div className="h-full bg-[#38BDF8]" style={{ width: `${v.progreso}%` }} />
            </div>
            <div className="relative mt-2 h-4 w-full rounded bg-[#050507]">
              {v.visible.map((e) => (
                <span
                  key={e.id}
                  className="absolute top-0 h-full"
                  style={{
                    left: `${Math.min(100, (e.tMs / durationMs) * 100)}%`,
                    width: 2,
                    background: TYPE_COLORS[e.tipo as EventKind] ?? '#94A3B8',
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#1E293B] text-slate-400">
              {COLS.map((c) => (
                <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(({ replay: r }) => (
              <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-b border-[#1E293B] last:border-0">
                <td data-col="fabrica" className="whitespace-nowrap px-3 py-2">
                  {r.factory.nombre}
                </td>
                <td data-col="minutos" className="mono px-3 py-2">
                  {String(r.resultado.minutos)}
                </td>
                <td data-col="tokens" className="mono px-3 py-2">
                  {String(r.resultado.tokens)}
                </td>
                <td data-col="usd" className="mono whitespace-nowrap px-3 py-2">
                  {formatUsd(r.resultado.usd)}
                </td>
                <td data-col="curva" className="mono whitespace-nowrap px-3 py-2">
                  {(r.resultado.curva ?? []).join(' → ')}
                </td>
                <td data-col="rechazos" className="mono px-3 py-2">
                  {String(r.resultado.rechazosVisuales)}
                </td>
                <td data-col="resultado" className="whitespace-nowrap px-3 py-2">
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
