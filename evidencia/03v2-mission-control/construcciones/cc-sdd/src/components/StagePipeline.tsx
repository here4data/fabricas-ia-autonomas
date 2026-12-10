import type { FactoryReplay } from '../types/replay';
import { EVENT_COLORS, type ReplayView } from '../utils/replayEngine';

interface Props { replay: FactoryReplay; view: ReplayView; mobile: boolean; }

export default function StagePipeline({ replay, view, mobile }: Props) {
  const etapas = replay.factory.etapas;
  const perRow = mobile ? 1 : 5;
  const w = mobile ? 340 : 200;
  const h = 110;
  const gx = 40;
  const gy = 36;
  const cols = Math.min(perRow, etapas.length);
  const rows = Math.ceil(etapas.length / perRow);
  const W = cols * w + (cols - 1) * gx;
  const H = rows * h + (rows - 1) * gy;
  const pos = (i: number) => ({ x: (i % perRow) * (w + gx), y: Math.floor(i / perRow) * (h + gy) });

  const arrows = etapas.slice(1).map((_, k) => {
    const a = pos(k);
    const b = pos(k + 1);
    let d: string;
    if (a.y === b.y) {
      d = `M ${a.x + w} ${a.y + h / 2} L ${b.x} ${b.y + h / 2}`;
    } else if (mobile) {
      d = `M ${a.x + w / 2} ${a.y + h} L ${b.x + w / 2} ${b.y}`;
    } else {
      const my = a.y + h + gy / 2;
      d = `M ${a.x + w / 2} ${a.y + h} L ${a.x + w / 2} ${my} L ${b.x + w / 2} ${my} L ${b.x + w / 2} ${b.y}`;
    }
    return <path key={k} d={d} fill="none" stroke="#475569" strokeWidth="2" markerEnd="url(#flecha)" />;
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" style={{ maxWidth: W }} role="img" aria-label="Pipeline de etapas">
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
        </marker>
      </defs>
      {arrows}
      {etapas.map((s, i) => {
        const { x, y } = pos(i);
        const estado = view.stageStatus[s.id];
        const color = EVENT_COLORS[s.tipo] ?? '#94A3B8';
        const style =
          estado === 'activa'
            ? { border: `2px solid ${color}`, background: '#0F1117' }
            : estado === 'hecha'
              ? { border: `1px solid ${color}66`, background: `${color}22` }
              : { border: '1px solid #334155', background: '#111318', color: '#64748B' };
        return (
          <foreignObject key={s.id} x={x} y={y} width={w} height={h}>
            <div
              data-testid={`etapa-${s.id}`}
              data-estado={estado}
              data-cuenta={view.stageCounts[s.id]}
              className={`flex h-full w-full flex-col justify-between rounded-md p-2 text-[13px] leading-tight ${estado === 'activa' ? 'pulso' : ''}`}
              style={{ ...style, boxSizing: 'border-box', overflowWrap: 'anywhere' }}
            >
              <span>{s.label}</span>
              <span className="mono text-xs opacity-80">{view.stageCounts[s.id]}</span>
            </div>
          </foreignObject>
        );
      })}
    </svg>
  );
}
