import type { FactoryReplay } from '../types/replay';
import { computeAll, TYPE_COLORS } from '../utils/replayEngine';

interface Props {
  replays: FactoryReplay[];
  timeMs: number;
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

const COLS = ['Fábrica', 'Minutos', 'Tokens', 'USD', 'Curva de fallos', 'Rechazos visuales', 'Resultado'];

export default function AllFactoriesView({ replays, timeMs, durationMs, onOpen }: Props) {
  const rows = computeAll(replays, timeMs);
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-4 p-3">
      <div className="flex flex-col gap-3">
        {rows.map(({ replay: r, view: v }) => {
          const etapa = v.activeStage ? r.factory.etapas.find((s) => s.id === v.activeStage) : null;
          return (
            <div
              key={r.factory.id}
              data-testid={`carril-${r.factory.id}`}
              data-etapa={v.activeStage ?? ''}
              data-progreso={v.progreso}
              data-terminada={v.terminada ? 'true' : 'false'}
              role="button"
              tabIndex={0}
              className="panel cursor-pointer p-3 hover:border-sky-700"
              onClick={() => onOpen(r.factory.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(r.factory.id); }}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-bold">{r.factory.nombre}</span>
                <span className="font-mono text-xs text-slate-400 wrap-any">{r.factory.cliente} · {r.factory.modelo}</span>
                <span className="text-xs text-sky-300">{etapa ? etapa.label : ''}</span>
                {v.terminada && <span className="text-xs font-bold text-emerald-400">✓ terminó</span>}
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded bg-slate-800">
                <div className="h-full bg-sky-500" style={{ width: `${v.progreso}%` }} />
              </div>
              <svg className="mt-2 block h-6 w-full" viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="0" width="1000" height="20" fill="#050507" />
                {v.visible.map((e) => (
                  <rect
                    key={e.id}
                    x={Math.min(998, (e.tMs / durationMs) * 1000)}
                    y="2"
                    width="2"
                    height="16"
                    fill={TYPE_COLORS[e.tipo] ?? '#64748B'}
                  />
                ))}
              </svg>
            </div>
          );
        })}
      </div>
      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-slate-400">
              {COLS.map((c) => (
                <th key={c} className="whitespace-nowrap border-b border-slate-800 px-3 py-2">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ replay: r }) => {
              const res = r.resultado;
              return (
                <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-b border-slate-800">
                  <td data-col="fabrica" className="px-3 py-2">{r.factory.nombre}</td>
                  <td data-col="minutos" className="px-3 py-2 font-mono">{String(res.minutos)}</td>
                  <td data-col="tokens" className="px-3 py-2 font-mono">{String(res.tokens)}</td>
                  <td data-col="usd" className="px-3 py-2 font-mono">{res.usd === null ? 'sin precio' : res.usd.toFixed(2)}</td>
                  <td data-col="curva" className="px-3 py-2 font-mono">{res.curva.join(' → ')}</td>
                  <td data-col="rechazos" className="px-3 py-2 font-mono">{String(res.rechazosVisuales)}</td>
                  <td data-col="resultado" className="px-3 py-2">{res.aceptada ? 'Aceptada' : 'No aceptada'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
