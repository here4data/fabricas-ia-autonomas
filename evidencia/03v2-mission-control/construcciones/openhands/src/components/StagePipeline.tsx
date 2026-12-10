import { useEffect, useState } from 'react';
import type { Stage } from '../types/replay';
import type { StageStatus } from '../utils/replayEngine';
import { TYPE_COLORS } from '../utils/replayEngine';

interface Props {
  etapas: Stage[];
  status: Record<string, StageStatus>;
  counts: Record<string, number>;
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

function wrap(label: string, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of label.split(/\s+/).filter(Boolean)) {
    let w = word;
    while (w.length > max) {
      if (cur) { lines.push(cur); cur = ''; }
      lines.push(w.slice(0, max));
      w = w.slice(max);
    }
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export default function StagePipeline({ etapas, status, counts }: Props) {
  const mobile = useIsMobile();
  const cols = mobile ? 1 : 5;
  const nodeW = mobile ? 300 : 180;
  const gapX = 50;
  const gapY = 44;
  const maxChars = mobile ? 32 : 20;
  const lines = etapas.map((s) => wrap(s.label, maxChars));
  const maxLines = Math.max(...lines.map((l) => l.length));
  const nodeH = 14 + maxLines * 17 + 30;
  const rows = Math.ceil(etapas.length / cols);
  const W = cols * nodeW + (cols - 1) * gapX;
  const H = rows * nodeH + (rows - 1) * gapY;
  const pos = (i: number) => ({ x: (i % cols) * (nodeW + gapX), y: Math.floor(i / cols) * (nodeH + gapY) });

  return (
    <svg
      data-testid="pipeline"
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      style={{ maxWidth: mobile ? undefined : W * 1.3 }}
      role="img"
      aria-label="Pipeline de etapas"
    >
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#64748B" />
        </marker>
      </defs>
      {etapas.slice(0, -1).map((s, i) => {
        const a = pos(i);
        const b = pos(i + 1);
        let d: string;
        if (b.y === a.y) {
          d = `M${a.x + nodeW} ${a.y + nodeH / 2} L${b.x} ${b.y + nodeH / 2}`;
        } else if (mobile) {
          d = `M${a.x + nodeW / 2} ${a.y + nodeH} L${b.x + nodeW / 2} ${b.y}`;
        } else {
          const my = a.y + nodeH + gapY / 2;
          d = `M${a.x + nodeW / 2} ${a.y + nodeH} L${a.x + nodeW / 2} ${my} L${b.x + nodeW / 2} ${my} L${b.x + nodeW / 2} ${b.y}`;
        }
        return <path key={s.id} d={d} fill="none" stroke="#64748B" strokeWidth={1.5} markerEnd="url(#flecha)" />;
      })}
      {etapas.map((s, i) => {
        const { x, y } = pos(i);
        const st = status[s.id] ?? 'pendiente';
        const color = TYPE_COLORS[s.tipo] ?? '#94A3B8';
        const stroke = st === 'activa' ? color : st === 'hecha' ? color : '#334155';
        return (
          <g
            key={s.id}
            data-testid={`etapa-${s.id}`}
            data-estado={st}
            data-cuenta={counts[s.id] ?? 0}
            transform={`translate(${x} ${y})`}
            className={st === 'activa' ? 'nodo-activo' : undefined}
          >
            <title>{s.label}</title>
            <rect
              width={nodeW}
              height={nodeH}
              rx={8}
              fill={st === 'hecha' ? color : '#0F1117'}
              fillOpacity={st === 'hecha' ? 0.15 : 1}
              stroke={stroke}
              strokeOpacity={st === 'hecha' ? 0.5 : 1}
              strokeWidth={st === 'activa' ? 3 : 1}
            />
            <text fontSize={13} fill={st === 'pendiente' ? '#64748B' : '#E2E8F0'} aria-hidden="true">
              {lines[i].map((ln, k) => (
                <tspan key={k} x={10} y={22 + k * 17}>{ln}</tspan>
              ))}
            </text>
            <text
              x={10}
              y={nodeH - 10}
              fontSize={12}
              fontFamily="ui-monospace, Menlo, Consolas, monospace"
              fill={st === 'pendiente' ? '#64748B' : color}
            >
              {counts[s.id] ?? 0}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
