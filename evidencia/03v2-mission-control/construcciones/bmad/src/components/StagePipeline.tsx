import type { FactoryReplay, ReplayView } from '../types/replay';
import { TYPE_COLORS } from '../utils/replayEngine';

const NODE_H = 88;

export default function StagePipeline({
  replay,
  view,
  mobile,
}: {
  replay: FactoryReplay;
  view: ReplayView;
  mobile: boolean;
}) {
  const etapas = replay.factory.etapas;
  const perRow = mobile ? 1 : 5;
  const nodeW = mobile ? 260 : 160;
  const gapX = mobile ? 0 : 40;
  const gapY = 36;
  const width = perRow * nodeW + (perRow - 1) * gapX;
  const rows = Math.ceil(etapas.length / perRow);
  const height = rows * NODE_H + (rows - 1) * gapY;
  const pos = (i: number) => ({
    x: (i % perRow) * (nodeW + gapX),
    y: Math.floor(i / perRow) * (NODE_H + gapY),
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      style={{ maxWidth: width * 1.4 }}
      role="img"
      aria-label="Pipeline de etapas"
    >
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#64748B" />
        </marker>
      </defs>
      {etapas.slice(1).map((_, k) => {
        const a = pos(k);
        const b = pos(k + 1);
        let d: string;
        if (b.y === a.y) {
          d = `M${a.x + nodeW} ${a.y + NODE_H / 2} L${b.x} ${b.y + NODE_H / 2}`;
        } else if (mobile) {
          d = `M${a.x + nodeW / 2} ${a.y + NODE_H} L${b.x + nodeW / 2} ${b.y}`;
        } else {
          const my = a.y + NODE_H + gapY / 2;
          d = `M${a.x + nodeW / 2} ${a.y + NODE_H} L${a.x + nodeW / 2} ${my} L${b.x + nodeW / 2} ${my} L${b.x + nodeW / 2} ${b.y}`;
        }
        return <path key={k} d={d} fill="none" stroke="#64748B" strokeWidth={1.5} markerEnd="url(#flecha)" />;
      })}
      {etapas.map((s, i) => {
        const { x, y } = pos(i);
        const estado = view.stageStatus[s.id];
        const color = TYPE_COLORS[s.tipo] ?? '#94A3B8';
        const activa = estado === 'activa';
        const hecha = estado === 'hecha';
        return (
          <g key={s.id} data-testid={`etapa-${s.id}`} data-estado={estado} data-cuenta={view.stageCounts[s.id]}>
            <rect
              x={x}
              y={y}
              width={nodeW}
              height={NODE_H}
              rx={8}
              className={activa ? 'animate-pulse' : undefined}
              fill={hecha ? color : '#0F1117'}
              fillOpacity={hecha ? 0.15 : 1}
              stroke={activa ? color : hecha ? color : '#334155'}
              strokeOpacity={hecha ? 0.5 : 1}
              strokeWidth={activa ? 3 : 1}
            />
            <foreignObject x={x} y={y} width={nodeW} height={NODE_H}>
              <div
                style={{
                  boxSizing: 'border-box',
                  width: '100%',
                  height: '100%',
                  padding: '8px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  color: estado === 'pendiente' ? '#64748B' : '#E2E8F0',
                  overflowWrap: 'anywhere',
                }}
              >
                <span style={{ fontSize: 13, lineHeight: '16px' }}>{s.label}</span>
                <span className="mono" style={{ fontSize: 12, color: estado === 'pendiente' ? '#64748B' : color }}>
                  {view.stageCounts[s.id]}
                </span>
              </div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
}
