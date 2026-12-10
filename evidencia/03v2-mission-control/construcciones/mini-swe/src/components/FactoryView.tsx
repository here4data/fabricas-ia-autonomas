import { useMemo } from 'react';
import type { FactoryReplay } from '../types/replay';
import { EVENT_COLORS, computeView, formatClock } from '../utils/replayEngine';
import StagePipeline from './StagePipeline';

interface Props { replay: FactoryReplay; t: number; mobile: boolean; }

export default function FactoryView({ replay: r, t, mobile }: Props) {
  const v = useMemo(() => computeView(r, t), [r, t]);
  const l = v.latest;
  const kpi = (id: string, label: string, valor: string) => (
    <div className="panel p-3">
      <div className="text-xs text-[#94A3B8]">{label}</div>
      <div data-testid={id} data-valor={valor} className="mono text-xl">{valor}</div>
    </div>
  );
  return (
    <div data-testid="vista-fabrica" className="flex flex-col gap-4">
      <div className="panel p-3">
        <h2 className="text-lg font-bold wrapany">{r.factory.nombre}</h2>
        <div className="mono text-xs text-[#94A3B8] wrapany">{r.factory.cliente} · {r.factory.modelo}</div>
      </div>

      <div className="panel p-3">
        <StagePipeline etapas={r.factory.etapas} view={v} mobile={mobile} />
      </div>

      <div className="panel flex flex-col gap-2 p-3">
        <h3 className="font-bold">Paso actual</h3>
        <div className="text-xs text-[#94A3B8]">Resumen</div>
        <div data-testid="paso-resumen" className="wrapany">{l?.summary ?? ''}</div>
        <div className="text-xs text-[#94A3B8]">Actor</div>
        <div data-testid="paso-actor" className="mono wrapany">{l?.actor ?? ''}</div>
        <div className="text-xs text-[#94A3B8]">Archivo</div>
        <div data-testid="paso-archivo" className="mono wrapany">{l?.filePath ?? ''}</div>
        <div className="text-xs text-[#94A3B8]">Comando</div>
        <div data-testid="paso-comando" className="mono max-h-40 overflow-auto whitespace-pre-wrap wrapany rounded bg-[#050507] p-2">{l?.command ?? ''}</div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpi('kpi-tokens', 'Tokens', String(Math.round(v.tokens)))}
        {kpi('kpi-usd', 'USD', v.usd.toFixed(2))}
        {kpi('kpi-archivos', 'Archivos', String(v.archivos))}
        {kpi('kpi-reparaciones', 'Reparaciones', String(v.reparaciones))}
        {kpi('kpi-fallos', 'Fallos de suite', String(v.fallosSuite))}
        {kpi('kpi-rechazos', 'Rechazos visuales', String(v.rechazosVisuales))}
      </div>

      <div className="panel p-3">
        <h3 className="mb-2 font-bold">Log de eventos</h3>
        <ul data-testid="log-eventos" className="flex max-h-96 flex-col gap-1 overflow-auto">
          {v.log.map((e) => (
            <li key={e.id} data-testid="evento" data-evento-id={e.id} className="flex flex-wrap items-start gap-2 text-sm">
              <span className="mono text-[#94A3B8]">{formatClock(e.tMs)}</span>
              <span
                className="mono rounded px-1.5 py-0.5 text-xs text-[#050507]"
                style={{ background: EVENT_COLORS[e.tipo] }}
              >
                {e.tipo}
              </span>
              <span className="min-w-0 flex-1 wrapany">{e.summary}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel flex flex-col gap-1 p-3">
        <h3 className="font-bold">Resultado final</h3>
        <div className="mono wrapany">Curva de fallos: {r.resultado.curva.join(' → ')}</div>
        <div className="mono">Minutos de construcción: {String(r.resultado.minutos)}</div>
        <div data-testid="resultado" className="font-bold">{r.resultado.aceptada ? 'Aceptada' : 'No aceptada'}</div>
      </div>
    </div>
  );
}
