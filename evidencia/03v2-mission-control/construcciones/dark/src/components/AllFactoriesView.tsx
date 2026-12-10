import type { FactoryReplay } from '../types/replay';
import { colorOf, computeAll } from '../utils/replayEngine';

interface Props {
  replays: FactoryReplay[];
  timeMs: number;
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

export default function AllFactoriesView({ replays, timeMs, durationMs, onOpen }: Props) {
  const rows = computeAll(replays, timeMs);
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.map(({ replay: r, view: v }) => {
          const label = r.factory.etapas.find((s) => s.id === v.activeStage)?.label ?? '';
          return (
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
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-bold">{r.factory.nombre}</span>
                <span className="mono wrap-any text-xs text-slate-400">
                  {r.factory.cliente} · {r.factory.modelo}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-sm">
                <span className="wrap-any text-slate-300">{label}</span>
                {v.terminada && <span className="whitespace-nowrap text-emerald-400">✓ terminó</span>}
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded bg-[#1E293B]">
                <div className="h-full bg-[#38BDF8]" style={{ width: `${v.progreso}%` }} />
              </div>
              <svg
                viewBox="0 0 1000 16"
                preserveAspectRatio="none"
                className="mt-2 block h-4 w-full rounded bg-[#050507]"
                aria-hidden="true"
              >
                {v.visible.map((e) => (
                  <rect
                    key={e.id}
                    x={Math.min(998, (e.tMs / durationMs) * 1000)}
                    y={0}
                    width={2}
                    height={16}
                    fill={colorOf(e.tipo)}
                  />
                ))}
              </svg>
            </div>
          );
        })}
      </div>

      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full border-collapse text-left text-sm">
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
            {rows.map(({ replay: r }) => {
              const res = r.resultado;
              return (
                <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-b border-[#1E293B] last:border-0">
                  <td data-col="fabrica" className="whitespace-nowrap px-3 py-2">
                    {r.factory.nombre}
                  </td>
                  <td data-col="minutos" className="mono px-3 py-2">
                    {String(res.minutos)}
                  </td>
                  <td data-col="tokens" className="mono px-3 py-2">
                    {String(res.tokens)}
                  </td>
                  <td data-col="usd" className="mono whitespace-nowrap px-3 py-2">
                    {res.usd === null || res.usd === undefined ? 'sin precio' : res.usd.toFixed(2)}
                  </td>
                  <td data-col="curva" className="mono whitespace-nowrap px-3 py-2">
                    {(Array.isArray(res.curva) ? res.curva : []).join(' → ')}
                  </td>
                  <td data-col="rechazos" className="mono px-3 py-2">
                    {String(res.rechazosVisuales)}
                  </td>
                  <td data-col="resultado" className="whitespace-nowrap px-3 py-2">
                    {res.aceptada ? 'Aceptada' : 'No aceptada'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
