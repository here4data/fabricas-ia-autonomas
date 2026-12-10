import type { FactoryReplay, ReplayView } from '../types/replay';
import { KIND_COLOR } from '../utils/replayEngine';

// Layout generado desde los datos: filas de hasta `porFila` nodos (5 en escritorio, 1 en móvil).
export default function StagePipeline({ r, v, porFila }: { r: FactoryReplay; v: ReplayView; porFila: number }) {
  const W = 180, H = 70, GX = 40, GY = 50;
  const etapas = r.factory.etapas;
  const filas = Math.ceil(etapas.length / porFila);
  const ancho = Math.min(etapas.length, porFila) * (W + GX) - GX + 20;
  const alto = filas * (H + GY) - GY + 20;
  const pos = (i: number) => ({ x: 10 + (i % porFila) * (W + GX), y: 10 + Math.floor(i / porFila) * (H + GY) });
  const partir = (l: string): string[] => {
    if (l.length <= 22) return [l];
    const k = l.lastIndexOf(' ', 22);
    return k > 0 ? [l.slice(0, k), l.slice(k + 1)] : [l.slice(0, 22), l.slice(22)];
  };
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="w-full h-auto" role="img" aria-label="Pipeline de etapas">
      {etapas.slice(1).map((_, i) => {
        const a = pos(i), b = pos(i + 1);
        const misma = a.y === b.y;
        return <line key={i} x1={misma ? a.x + W : a.x + W / 2} y1={misma ? a.y + H / 2 : a.y + H}
          x2={misma ? b.x : b.x + W / 2} y2={misma ? b.y + H / 2 : b.y} stroke="#1E293B" strokeWidth={2} strokeDasharray="5 4" />;
      })}
      {etapas.map((s, i) => {
        const { x, y } = pos(i);
        const st = v.stageStatus[s.id];
        const color = KIND_COLOR[s.tipo] ?? '#38BDF8';
        const lineas = partir(s.label);
        return (
          <g key={s.id} data-testid={`etapa-${s.id}`} data-estado={st} data-cuenta={v.stageCounts[s.id]}>
            <rect x={x} y={y} width={W} height={H} rx={10} fill={st === 'hecha' ? `${color}22` : '#0F1117'}
              stroke={st === 'activa' ? color : st === 'hecha' ? `${color}88` : '#1E293B'} strokeWidth={st === 'activa' ? 3 : 1.5}
              className={st === 'activa' ? 'pulse-dot' : ''} />
            {lineas.map((l, k) => (
              <text key={k} x={x + W / 2} y={y + (lineas.length === 1 ? 30 : 22) + k * 16} textAnchor="middle"
                fontSize={13} fill={st === 'pendiente' ? '#64748B' : '#E2E8F0'} fontFamily="ui-monospace, monospace">{l}</text>
            ))}
            <text x={x + W / 2} y={y + H - 10} textAnchor="middle" fontSize={12} fill={color} fontFamily="ui-monospace, monospace">
              {v.stageCounts[s.id]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
