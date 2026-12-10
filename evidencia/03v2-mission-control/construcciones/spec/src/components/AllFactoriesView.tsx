import { KIND_COLORS, fmtUsdOrNone, type ReplayView } from '../utils/replayEngine';

interface Props {
  views: ReplayView[];
  timeMs: number;
  durationMs: number;
  onOpen: (factoryId: string) => void;
}

const COLS = ['Fábrica', 'Minutos', 'Tokens', 'USD', 'Curva de fallos', 'Rechazos visuales', 'Resultado'];

export default function AllFactoriesView({ views, timeMs, durationMs, onOpen }: Props) {
  return (
    <div data-testid="vista-todas" className="flex flex-col gap-3">
      {views.map((v) => {
        const r = v.replay;
        const stage = r.factory.etapas.find((s) => s.id === v.activeStage);
        return (
          <div
            key={r.factory.id}
            data-testid={'carril-' + r.factory.id}
            data-etapa={v.activeStage ?? ''}
            data-progreso={v.progreso}
            data-terminada={v.terminada ? 'true' : 'false'}
            role="button"
            tabIndex={0}
            className="panel cursor-pointer p-3"
            onClick={() => onOpen(r.factory.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen(r.factory.id);
              }
            }}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-semibold">{r.factory.nombre}</span>
              <span className="mono wrap text-xs" style={{ color: '#94A3B8' }}>
                {r.factory.cliente} · {r.factory.modelo}
              </span>
              <span className="wrap text-xs" style={{ color: stage ? KIND_COLORS[stage.tipo] : '#64748B' }}>
                {stage ? stage.label : ''}
              </span>
              {v.terminada && <span className="ml-auto text-xs" style={{ color: '#10B981' }}>✓ terminó</span>}
            </div>
            <div className="mt-2 h-2 w-full rounded" style={{ background: '#1E293B' }}>
              <div className="h-2 rounded" style={{ width: v.progreso + '%', background: '#38BDF8' }} />
            </div>
            <svg className="mt-2 block h-5 w-full" preserveAspectRatio="none" viewBox="0 0 1000 20" aria-hidden="true">
              <rect x="0" y="0" width="1000" height="20" fill="#0B0D12" />
              {r.events
                .filter((e) => e.tMs <= timeMs)
                .map((e) => (
                  <rect
                    key={e.id}
                    x={Math.min(998, (e.tMs / durationMs) * 1000)}
                    y="0"
                    width="2"
                    height="20"
                    fill={KIND_COLORS[e.tipo]}
                  />
                ))}
            </svg>
          </div>
        );
      })}
      <div className="panel overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {COLS.map((c) => (
                <th key={c} className="whitespace-nowrap border-b px-3 py-2 text-left" style={{ borderColor: '#1E293B' }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {views.map((v) => {
              const r = v.replay;
              const res = r.resultado;
              return (
                <tr key={r.factory.id} data-testid={'fila-' + r.factory.id}>
                  <td data-col="fabrica" className="whitespace-nowrap px-3 py-2">{r.factory.nombre}</td>
                  <td data-col="minutos" className="mono px-3 py-2">{String(res.minutos)}</td>
                  <td data-col="tokens" className="mono px-3 py-2">{String(res.tokens)}</td>
                  <td data-col="usd" className="mono whitespace-nowrap px-3 py-2">{fmtUsdOrNone(res.usd)}</td>
                  <td data-col="curva" className="mono whitespace-nowrap px-3 py-2">{(res.curva ?? []).join(' → ')}</td>
                  <td data-col="rechazos" className="mono px-3 py-2">{String(res.rechazosVisuales)}</td>
                  <td data-col="resultado" className="whitespace-nowrap px-3 py-2">{res.aceptada ? 'Aceptada' : 'No aceptada'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
