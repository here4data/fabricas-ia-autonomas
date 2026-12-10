import { useEffect, useState } from 'react';
import type { Stage } from '../types/replay';
import { colorOf } from '../utils/replayEngine';

interface Props {
  etapas: Stage[];
  counts: Record<string, number>;
  status: Record<string, 'activa' | 'hecha' | 'pendiente'>;
}

function useIsMobile(): boolean {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const h = () => setM(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return m;
}

export default function StagePipeline({ etapas, counts, status }: Props) {
  const mobile = useIsMobile();
  const cols = mobile ? 1 : 5;
  const nodeW = mobile ? 280 : 160;
  const nodeH = mobile ? 76 : 88;
  const gapX = 40;
  const gapY = 44;
  const rows = Math.ceil(etapas.length / cols);
  const width = cols * nodeW + (cols - 1) * gapX;
  const height = rows * nodeH + (rows - 1) * gapY;
  const pos = (i: number) => ({
    x: (i % cols) * (nodeW + gapX),
    y: Math.floor(i / cols) * (nodeH + gapY),
  });

  const arrows = etapas.slice(1).map((_, k) => {
    const a = pos(k);
    const b = pos(k + 1);
    let d: string;
    if (a.y === b.y) {
      d = `M ${a.x + nodeW} ${a.y + nodeH / 2} L ${b.x} ${b.y + nodeH / 2}`;
    } else if (cols === 1) {
      d = `M ${a.x + nodeW / 2} ${a.y + nodeH} L ${b.x + nodeW / 2} ${b.y}`;
    } else {
      const my = a.y + nodeH + gapY / 2;
      d = `M ${a.x + nodeW / 2} ${a.y + nodeH} L ${a.x + nodeW / 2} ${my} L ${b.x + nodeW / 2} ${my} L ${b.x + nodeW / 2} ${b.y}`;
    }
    return <path key={k} d={d} fill="none" stroke="#475569" strokeWidth={2} markerEnd="url(#flecha)" />;
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label="Pipeline de etapas">
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
        </marker>
      </defs>
      {arrows}
      {etapas.map((s, i) => {
        const { x, y } = pos(i);
        const st = status[s.id] ?? 'pendiente';
        const color = colorOf(s.tipo);
        const stroke = st === 'activa' ? color : st === 'hecha' ? '#1E293B' : '#334155';
        const fill = st === 'hecha' ? `${color}22` : '#0F1117';
        return (
          <g
            key={s.id}
            data-testid={`etapa-${s.id}`}
            data-estado={st}
            data-cuenta={counts[s.id] ?? 0}
            className={st === 'activa' ? 'stage-active' : ''}
          >
            <rect x={x} y={y} width={nodeW} height={nodeH} rx={8} fill={fill} stroke={stroke} strokeWidth={st === 'activa' ? 3 : 1.5} />
            <foreignObject x={x} y={y} width={nodeW} height={nodeH}>
              <div
                style={{
                  boxSizing: 'border-box',
                  width: '100%',
                  height: '100%',
                  padding: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  color: st === 'pendiente' ? '#94A3B8' : '#E2E8F0',
                  overflow: 'hidden',
                }}
              >
                <div style={{ fontSize: 13, lineHeight: '16px', overflowWrap: 'anywhere' }}>{s.label}</div>
                <div className="mono" style={{ fontSize: 12, color }}>
                  {counts[s.id] ?? 0}
                </div>
              </div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
}
