import type { ReplayView, Stage } from '../types/replay';
import { EVENT_COLORS } from '../utils/replayEngine';

interface Props { etapas: Stage[]; view: ReplayView; mobile: boolean; }

const W = 210;
const H = 92;
const GX = 40;
const GY = 44;

export default function StagePipeline({ etapas, view, mobile }: Props) {
  const perRow = mobile ? 1 : 5;
  const rows = Math.ceil(etapas.length / perRow);
  const cols = Math.min(perRow, etapas.length);
  const width = cols * W + (cols - 1) * GX + 4;
  const height = rows * H + (rows - 1) * GY + 4;
  const pos = etapas.map((_, i) => ({
    x: 2 + (i % perRow) * (W + GX),
    y: 2 + Math.floor(i / perRow) * (H + GY),
  }));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Pipeline de etapas">
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#64748B" />
        </marker>
      </defs>
      {pos.slice(1).map((b, k) => {
        const a = pos[k];
        const sameRow = a.y === b.y;
        const d = sameRow
          ? `M${a.x + W},${a.y + H / 2} L${b.x},${b.y + H / 2}`
          : `M${a.x + W / 2},${a.y + H} L${a.x + W / 2},${a.y + H + GY / 2} L${b.x + W / 2},${a.y + H + GY / 2} L${b.x + W / 2},${b.y}`;
        return <path key={k} d={d} stroke="#64748B" strokeWidth={2} fill="none" markerEnd="url(#flecha)" />;
      })}
      {etapas.map((s, i) => {
        const st = view.stageStatus[s.id];
        const color = EVENT_COLORS[s.tipo];
        const { x, y } = pos[i];
        return (
          <g key={s.id} data-testid={`etapa-${s.id}`} data-estado={st} data-cuenta={view.stageCounts[s.id]}>
            <rect
              x={x} y={y} width={W} height={H} rx={8}
              className={st === 'activa' ? 'stage-active' : undefined}
              fill={st === 'hecha' ? `${color}22` : '#0F1117'}
              stroke={st === 'activa' ? color : st === 'hecha' ? `${color}88` : '#334155'}
              strokeWidth={st === 'activa' ? 3 : 1.5}
            />
            <foreignObject x={x} y={y} width={W} height={H}>
              <div
                style={{
                  boxSizing: 'border-box', width: '100%', height: '100%', padding: 8,
                  display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                  color: st === 'pendiente' ? '#94A3B8' : '#E2E8F0', fontSize: 14, overflow: 'hidden',
                }}
              >
                <span style={{ overflowWrap: 'anywhere', lineHeight: 1.2 }}>{s.label}</span>
                <span className="mono" style={{ fontSize: 12, color: st === 'pendiente' ? '#64748B' : color }}>
                  {view.stageCounts[s.id]} eventos
                </span>
              </div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
}
