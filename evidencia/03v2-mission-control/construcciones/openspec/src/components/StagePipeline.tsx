import { useEffect, useState } from 'react';
import { colorOf } from '../colors';
import type { Stage, StageStatus } from '../types/replay';

interface Props {
  etapas: Stage[];
  counts: Record<string, number>;
  status: Record<string, StageStatus>;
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

/** Parte el texto en líneas cuya concatenación es exactamente el original. */
export function wrapLines(text: string, max: number): string[] {
  const tokens = text.match(/\S+\s*/g) ?? [text];
  const lines: string[] = [];
  let cur = '';
  for (const tok of tokens) {
    if ((cur + tok).trimEnd().length <= max) {
      cur += tok;
      continue;
    }
    if (cur) lines.push(cur);
    cur = '';
    let rest = tok;
    while (rest.trimEnd().length > max) {
      lines.push(rest.slice(0, max));
      rest = rest.slice(max);
    }
    cur = rest;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export default function StagePipeline({ etapas, counts, status }: Props) {
  const mobile = useIsMobile();
  const perRow = mobile ? 1 : 5;
  const nodeW = mobile ? 300 : 176;
  const gapX = mobile ? 0 : 30;
  const gapY = 34;
  const W = mobile ? 320 : perRow * nodeW + (perRow - 1) * gapX + 20;
  const maxChars = Math.floor((nodeW - 20) / 7);
  const LH = 16;

  const nodes = etapas.map((s, i) => {
    const lines = wrapLines(s.label, maxChars);
    return { s, i, lines, h: 22 + lines.length * LH + 26, row: Math.floor(i / perRow), col: i % perRow };
  });
  const rows = Math.ceil(nodes.length / perRow);
  const rowH: number[] = [];
  for (let r = 0; r < rows; r++) rowH.push(Math.max(...nodes.filter((n) => n.row === r).map((n) => n.h)));
  const rowY: number[] = [];
  let acc = 10;
  for (let r = 0; r < rows; r++) {
    rowY.push(acc);
    acc += rowH[r] + gapY;
  }
  const H = acc - gapY + 10;
  const rowW = (r: number) => {
    const c = nodes.filter((n) => n.row === r).length;
    return c * nodeW + (c - 1) * gapX;
  };
  const xOf = (n: { col: number; row: number }) => (W - rowW(0)) / 2 + n.col * (nodeW + gapX);
  const pos = nodes.map((n) => ({ n, x: xOf(n), y: rowY[n.row], h: rowH[n.row] }));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block w-full"
      style={{ maxWidth: W * 1.4 }}
      role="img"
      aria-label="Pipeline de etapas"
    >
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#64748B" />
        </marker>
      </defs>
      {pos.slice(0, -1).map((a, i) => {
        const b = pos[i + 1];
        let d: string;
        if (a.n.row === b.n.row) {
          const y = a.y + a.h / 2;
          d = `M${a.x + nodeW},${y} L${b.x},${y}`;
        } else if (mobile) {
          d = `M${a.x + nodeW / 2},${a.y + a.h} L${b.x + nodeW / 2},${b.y}`;
        } else {
          const my = a.y + a.h + gapY / 2;
          d = `M${a.x + nodeW / 2},${a.y + a.h} L${a.x + nodeW / 2},${my} L${b.x + nodeW / 2},${my} L${b.x + nodeW / 2},${b.y}`;
        }
        return <path key={'f' + i} d={d} stroke="#64748B" strokeWidth="1.5" fill="none" markerEnd="url(#flecha)" />;
      })}
      {pos.map(({ n, x, y, h }) => {
        const st = status[n.s.id] ?? 'pendiente';
        const color = colorOf(n.s.tipo);
        return (
          <g
            key={n.s.id}
            data-testid={`etapa-${n.s.id}`}
            data-estado={st}
            data-cuenta={counts[n.s.id] ?? 0}
          >
            <rect
              x={x}
              y={y}
              width={nodeW}
              height={h}
              rx="8"
              fill={st === 'hecha' ? color : '#0F1117'}
              fillOpacity={st === 'hecha' ? 0.16 : 1}
              stroke={st === 'activa' ? color : st === 'hecha' ? color : '#334155'}
              strokeOpacity={st === 'hecha' ? 0.5 : 1}
              strokeWidth={st === 'activa' ? 3 : 1}
              className={st === 'activa' ? 'etapa-pulso' : undefined}
            />
            <text x={x + 10} y={y + 20} fontSize="13" fill={st === 'pendiente' ? '#64748B' : '#E2E8F0'}>
              {n.lines.map((l, k) => (
                <tspan key={k} x={x + 10} dy={k === 0 ? 0 : LH} xmlSpace="preserve">
                  {l}
                </tspan>
              ))}
            </text>
            <text
              x={x + 10}
              y={y + h - 8}
              fontSize="12"
              fontFamily="ui-monospace, Menlo, Consolas, monospace"
              fill={st === 'pendiente' ? '#64748B' : color}
            >
              {counts[n.s.id] ?? 0}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
