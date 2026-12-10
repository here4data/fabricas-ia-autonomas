import { useEffect, useRef, useState } from 'react';
import type { Stage } from '../types/replay';
import { KIND_COLORS, type StageStatus } from '../utils/replayEngine';

interface Props {
  etapas: Stage[];
  counts: Record<string, number>;
  status: Record<string, StageStatus>;
}

const CHAR_W = 7.8;
const LINE_H = 16;
const GAP_X = 28;
const GAP_Y = 32;
const PAD = 10;

function wrapLabel(label: string, maxChars: number): string[] {
  const words = label.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    let word = w;
    while (word.length > maxChars) {
      if (cur) {
        lines.push(cur + ' ');
        cur = '';
      }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    const next = cur ? cur + ' ' + word : word;
    if (next.length > maxChars && cur) {
      lines.push(cur + ' ');
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export default function StagePipeline({ etapas, counts, status }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 768px)').matches);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 900));
    ro.observe(el);
    setWidth(el.clientWidth || 900);
    const mq = window.matchMedia('(min-width: 768px)');
    const on = () => setDesktop(mq.matches);
    mq.addEventListener('change', on);
    return () => {
      ro.disconnect();
      mq.removeEventListener('change', on);
    };
  }, []);

  const perRow = desktop ? Math.min(5, etapas.length) : 1;
  const nodeW = Math.max(60, (width - GAP_X * (perRow - 1)) / perRow);
  const maxChars = Math.max(4, Math.floor((nodeW - 2 * PAD) / CHAR_W));
  const wrapped = etapas.map((s) => wrapLabel(s.label, maxChars));
  const rows = Math.ceil(etapas.length / perRow);
  const rowH: number[] = [];
  for (let r = 0; r < rows; r++) {
    const lines = Math.max(...wrapped.slice(r * perRow, (r + 1) * perRow).map((l) => l.length));
    rowH.push(PAD * 2 + lines * LINE_H + 22);
  }
  const rowY: number[] = [];
  let y = 4;
  for (let r = 0; r < rows; r++) {
    rowY.push(y);
    y += rowH[r] + GAP_Y;
  }
  const height = y - GAP_Y + 4;
  const pos = etapas.map((_, i) => {
    const r = Math.floor(i / perRow);
    const c = i % perRow;
    return { x: c * (nodeW + GAP_X), y: rowY[r], h: rowH[r], r };
  });

  return (
    <div ref={ref} className="w-full">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block" role="img" aria-label="Pipeline de etapas">
        <defs>
          <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="#64748B" />
          </marker>
        </defs>
        {pos.slice(0, -1).map((a, i) => {
          const b = pos[i + 1];
          let d: string;
          if (a.r === b.r) {
            d = `M${a.x + nodeW} ${a.y + a.h / 2} H${b.x}`;
          } else {
            const ay = a.y + a.h;
            const mid = ay + GAP_Y / 2;
            d = `M${a.x + nodeW / 2} ${ay} V${mid} H${b.x + nodeW / 2} V${b.y}`;
          }
          return <path key={i} d={d} fill="none" stroke="#64748B" strokeWidth="1.5" markerEnd="url(#flecha)" />;
        })}
        {etapas.map((s, i) => {
          const st = status[s.id] ?? 'pendiente';
          const color = KIND_COLORS[s.tipo];
          const p = pos[i];
          const fill = st === 'hecha' ? color + '26' : '#0F1117';
          const stroke = st === 'activa' ? color : st === 'hecha' ? color + '88' : '#334155';
          return (
            <g
              key={s.id}
              data-testid={'etapa-' + s.id}
              data-estado={st}
              data-cuenta={counts[s.id] ?? 0}
              className={st === 'activa' ? 'pulso' : undefined}
            >
              <rect x={p.x} y={p.y} width={nodeW} height={p.h} rx="6" fill={fill} stroke={stroke} strokeWidth={st === 'activa' ? 2.5 : 1} />
              <text x={p.x + PAD} y={p.y + PAD + 12} fontSize="13" fill={st === 'pendiente' ? '#94A3B8' : '#E2E8F0'}>
                {wrapped[i].map((ln, k) => (
                  <tspan key={k} x={p.x + PAD} dy={k === 0 ? 0 : LINE_H}>{ln}</tspan>
                ))}
              </text>
              <text x={p.x + PAD} y={p.y + p.h - 10} fontSize="13" fill={color} className="mono">
                {counts[s.id] ?? 0}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
