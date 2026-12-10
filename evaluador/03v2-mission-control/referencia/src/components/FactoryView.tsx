import type { FactoryReplay, ReplayView } from '../types/replay';
import { KIND_COLOR, clock, curva, fmtInt } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

const panel = 'rounded-lg border border-[#1E293B] bg-[#0F1117] p-4';

export default function FactoryView({ r, v, movil }: { r: FactoryReplay; v: ReplayView; movil: boolean }) {
  const kpis: [string, string, number, string][] = [
    ['kpi-tokens', 'Tokens', v.tokens, fmtInt(v.tokens)], ['kpi-usd', 'USD', Number(v.usd.toFixed(2)), v.usd.toFixed(2)],
    ['kpi-archivos', 'Archivos', v.archivos, String(v.archivos)], ['kpi-reparaciones', 'Reparaciones', v.reparaciones, String(v.reparaciones)],
    ['kpi-fallos', 'Fallos de suite', v.fallosSuite, String(v.fallosSuite)], ['kpi-rechazos', 'Rechazos visuales', v.rechazosVisuales, String(v.rechazosVisuales)],
  ];
  const l = v.latest;
  return (
    <section data-testid="vista-fabrica" className="grid gap-4 p-4 md:grid-cols-12">
      <div className="md:col-span-7 flex flex-col gap-4 min-w-0">
        <div className={panel}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 className="text-lg font-semibold">{r.factory.nombre}</h2>
            <span className="text-xs font-mono text-[#94A3B8]">{r.factory.cliente} · {r.factory.modelo}</span>
          </div>
          <StagePipeline r={r} v={v} porFila={movil ? 1 : 5} />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {kpis.map(([id, label, valor, texto]) => (
            <div key={id} className={panel}>
              <div className="text-xs text-[#94A3B8]">{label}</div>
              <div data-testid={id} data-valor={id === 'kpi-usd' ? v.usd.toFixed(2) : valor} className="text-2xl font-mono">{texto}</div>
            </div>
          ))}
        </div>
        <div className={panel}>
          <div className="text-xs text-[#94A3B8] mb-1">Resultado final</div>
          <div className="font-mono text-sm">Curva de fallos {curva(r.resultado.curva)} · {r.resultado.minutos} min de construcción</div>
          <div data-testid="resultado" className={`font-semibold ${r.resultado.aceptada ? 'text-[#10B981]' : 'text-[#F43F5E]'}`}>
            {r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}
          </div>
        </div>
      </div>
      <div className="md:col-span-5 flex flex-col gap-4 min-w-0">
        <div className={panel}>
          <div className="text-xs text-[#94A3B8] mb-2">Paso actual</div>
          <div data-testid="paso-resumen" className="font-medium [overflow-wrap:anywhere]">{l?.summary ?? ''}</div>
          <div data-testid="paso-actor" className="text-xs font-mono text-[#94A3B8] mt-1">{l?.actor ?? ''}</div>
          <div data-testid="paso-archivo" className="text-xs font-mono text-[#10B981] break-all">{l?.filePath ?? ''}</div>
          <pre data-testid="paso-comando" className="text-xs font-mono text-[#A78BFA] whitespace-pre-wrap break-all max-h-24 overflow-auto">{l?.command ?? ''}</pre>
        </div>
        <div className={`${panel} min-h-0`}>
          <div className="text-xs text-[#94A3B8] mb-2">Eventos</div>
          <ol data-testid="log-eventos" className="flex flex-col gap-1 max-h-[480px] overflow-auto">
            {v.log.map((e) => (
              <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex gap-2 text-sm items-start">
                <span className="font-mono text-xs text-[#64748B] shrink-0">{clock(e.tMs)}</span>
                <span className="font-mono text-[10px] px-1.5 rounded border shrink-0" style={{ borderColor: KIND_COLOR[e.tipo], color: KIND_COLOR[e.tipo] }}>{e.tipo}</span>
                <span className="[overflow-wrap:anywhere] min-w-0">{e.summary}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
