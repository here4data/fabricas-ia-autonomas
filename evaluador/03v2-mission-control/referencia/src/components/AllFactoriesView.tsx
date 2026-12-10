import type { FactoryReplay, ReplayView } from '../types/replay';
import { KIND_COLOR, curva, fmtInt, fmtUsd } from '../utils/replayEngine';

interface Fila { replay: FactoryReplay; view: ReplayView }

export default function AllFactoriesView({ filas, durationMs, onOpen }: { filas: Fila[]; durationMs: number; onOpen: (id: string) => void }) {
  return (
    <section data-testid="vista-todas" className="flex flex-col gap-4 p-4">
      <div className="rounded-lg border border-[#1E293B] bg-[#0F1117] p-3 flex flex-col gap-2">
        {filas.map(({ replay: r, view: v }) => {
          const etapa = r.factory.etapas.find((s) => s.id === v.activeStage);
          return (
            <button key={r.factory.id} data-testid={`carril-${r.factory.id}`} data-etapa={v.activeStage ?? ''}
              data-progreso={v.progreso} data-terminada={v.terminada} onClick={() => onOpen(r.factory.id)}
              className="text-left grid gap-1 md:grid-cols-[220px_1fr] md:items-center rounded p-2 hover:bg-[#050507]">
              <div className="min-w-0">
                <div className="font-semibold">{r.factory.nombre} {v.terminada && <span className="text-[#10B981] text-xs">✓ terminó</span>}</div>
                <div className="text-xs font-mono text-[#94A3B8]">{r.factory.cliente} · {r.factory.modelo}</div>
                <div className="text-xs text-[#38BDF8] break-words">{etapa ? etapa.label : v.terminada ? 'Fin' : ''}</div>
              </div>
              <div className="relative h-8 rounded bg-[#050507] border border-[#1E293B] overflow-hidden">
                <div className="absolute inset-y-0 left-0 bg-[#38BDF8]/10" style={{ width: `${(r.totalDurationMs / durationMs) * v.progreso}%` }} />
                {v.visible.map((e) => (
                  <span key={e.id} className="absolute top-1 bottom-1 w-[3px] rounded"
                    style={{ left: `${(e.tMs / durationMs) * 100}%`, background: KIND_COLOR[e.tipo] }} />
                ))}
              </div>
            </button>
          );
        })}
      </div>
      <div className="rounded-lg border border-[#1E293B] bg-[#0F1117] p-3 overflow-x-auto">
        <table data-testid="tabla-comparativa" className="w-full text-sm">
          <thead className="text-[#94A3B8] text-xs text-left">
            <tr><th className="p-1">Fábrica</th><th className="p-1">Minutos</th><th className="p-1">Tokens</th><th className="p-1">USD</th>
              <th className="p-1">Curva de fallos</th><th className="p-1">Rechazos visuales</th><th className="p-1">Resultado</th></tr>
          </thead>
          <tbody className="font-mono">
            {filas.map(({ replay: r }) => (
              <tr key={r.factory.id} data-testid={`fila-${r.factory.id}`} className="border-t border-[#1E293B]">
                <td className="p-1 font-sans">{r.factory.nombre}</td>
                <td className="p-1" data-col="minutos">{r.resultado.minutos}</td>
                <td className="p-1" data-col="tokens">{fmtInt(r.resultado.tokens)}</td>
                <td className="p-1" data-col="usd">{fmtUsd(r.resultado.usd)}</td>
                <td className="p-1" data-col="curva">{curva(r.resultado.curva)}</td>
                <td className="p-1" data-col="rechazos">{r.resultado.rechazosVisuales}</td>
                <td className="p-1" data-col="resultado">{r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
