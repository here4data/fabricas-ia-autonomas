import { useEffect, useState } from 'react';
import type { Stage } from '../types/replay';
import type { ReplayView } from '../utils/replayEngine';
import { TYPE_COLORS } from '../utils/replayEngine';

const NW = 180, NH = 76, GX = 44, GY = 40;

function useMobile() {
  const get = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const f = () => setM(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return m;
}

export default function StagePipeline({ etapas, view }: { etapas: Stage[]; view: ReplayView }) {
  const mobile = useMobile();
  const perRow = mobile ? 1 : 5;
  const rows = Math.ceil(etapas.length / perRow);
  const width = perRow * NW + (perRow - 1) * GX;
  const height = rows * NH + (rows - 1) * GY;
  const pos = etapas.map((_, i) => ({ x: (i % perRow) * (NW + GX), y: Math.floor(i / perRow) * (NH + GY) }));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block w-full"
      style={{ maxWidth: mobile ? 320 : undefined }}
      role="img"
      aria-label="Pipeline de etapas"
    >
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#64748B" />
        </marker>
      </defs>
      {pos.slice(1).map((p, k) => {
        const a = pos[k];
        const sameRow = a.y === p.y;
        const d = sameRow
          ? `M${a.x + NW},${a.y + NH / 2} L${p.x},${p.y + NH / 2}`
          : mobile
            ? `M${a.x + NW / 2},${a.y + NH} L${p.x + NW / 2},${p.y}`
            : `M${a.x + NW / 2},${a.y + NH} L${a.x + NW / 2},${a.y + NH + GY / 2} L${p.x + NW / 2},${a.y + NH + GY / 2} L${p.x + NW / 2},${p.y}`;
        return <path key={etapas[k + 1].id} d={d} fill="none" stroke="#64748B" strokeWidth="2" markerEnd="url(#flecha)" />;
      })}
      {etapas.map((s, i) => {
        const st = view.stageStatus[s.id];
        const color = TYPE_COLORS[s.tipo] ?? '#94A3B8';
        const stroke = st === 'activa' ? color : st === 'hecha' ? '#334155' : '#1E293B';
        const fill = st === 'hecha' ? 'rgba(148,163,184,0.12)' : '#0F1117';
        return (
          <g
            key={s.id}
            data-testid={`etapa-${s.id}`}
            data-estado={st}
            data-cuenta={view.stageCounts[s.id]}
            transform={`translate(${pos[i].x},${pos[i].y})`}
            className={st === 'activa' ? 'nodo-activo' : undefined}
          >
            <rect width={NW} height={NH} rx="8" fill={fill} stroke={stroke} strokeWidth={st === 'activa' ? 3 : 1.5} />
            <foreignObject width={NW} height={NH}>
              <div
                style={{
                  boxSizing: 'border-box', width: NW, height: NH, padding: '6px 8px', display: 'flex',
                  flexDirection: 'column', justifyContent: 'space-between',
                  color: st === 'pendiente' ? '#64748B' : '#E2E8F0', fontSize: 13, lineHeight: 1.2, overflow: 'hidden',
                  overflowWrap: 'anywhere',
                }}
              >
                <span>{s.label}</span>
                <span style={{ fontFamily: 'monospace', fontSize: 12, color: st === 'pendiente' ? '#64748B' : color }}>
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
