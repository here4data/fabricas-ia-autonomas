import { useEffect, useRef } from 'react';
import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';
import {
  BARRIER_X, EMITTER_X, RECEIVER_X, createParticles, stepParticle,
} from '../utils/chaosEngine';

interface Props { params: SimulationParams; kpis: LiveKPIs }

const COLORS = { healthy: '#10B981', corrupted: '#EF4444', blocked: '#F59E0B' } as const;
const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const counters = useRef({ evaluated: 0, corrupted: 0, blocked: 0, healthy: 0 });

  // Actualización síncrona durante el render: el siguiente frame ya usa los nuevos parámetros
  // y los contadores de evaluación vuelven a 0 en la lógica.
  if (paramsRef.current !== params) {
    paramsRef.current = params;
    kpisRef.current = kpis;
    counters.current = { evaluated: 0, corrupted: 0, blocked: 0, healthy: 0 };
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    const container = containerRef.current!;
    const ctx = canvas.getContext('2d')!;
    let w = 1, h = 1, dpr = 1;
    let particles: Particle[] = [];
    let raf = 0;
    let frames = 0;
    let time = 0;
    let last = performance.now();
    let lastAttr = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const nw = Math.max(1, rect.width), nh = Math.max(1, rect.height);
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(nw * dpr);
      canvas.height = Math.round(nh * dpr);
      if (particles.length === 0) {
        particles = createParticles(nw, nh);
      } else {
        const sx = nw / w, sy = nh / h;
        particles.forEach((p) => { p.x *= sx; p.y *= sy; });
      }
      w = nw; h = nh;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const writeAttrs = () => {
      const c = counters.current;
      canvas.setAttribute('data-activas', String(particles.length));
      canvas.setAttribute('data-frames', String(frames));
      canvas.setAttribute('data-evaluadas', String(c.evaluated));
      canvas.setAttribute('data-corruptas', String(c.corrupted));
      canvas.setAttribute('data-bloqueadas', String(c.blocked));
      canvas.setAttribute('data-sanas', String(c.healthy));
    };
    writeAttrs();

    const draw = () => {
      const p = paramsRef.current, k = kpisRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, w, h);

      const pulse = 1 + Math.sin(time * 0.08) * 0.1;
      const ex = w * EMITTER_X, ey = h / 2;
      ctx.fillStyle = '#3F3F46';
      ctx.beginPath(); ctx.arc(ex, ey, 22 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.font = `600 ${w < 500 ? 8 : 11}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#A1A1AA';
      const lw = ctx.measureText('FUENTES DE DATOS').width;
      const lx = Math.max(ex, lw / 2 + 4);
      ctx.fillText('FUENTES DE DATOS', lx, ey + 42);

      const bx = w * BARRIER_X;
      ctx.save();
      ctx.globalAlpha = 0.15 + (p.dataGovernance / 100) * 0.85;
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 1 + (p.dataGovernance / 100) * 5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(bx, 24); ctx.lineTo(bx, h - 8); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#A1A1AA';
      ctx.font = `600 ${w < 500 ? 8 : 11}px ${FONT}`;
      ctx.fillText('CAPA DE GOBERNANZA Y ARQUITECTURA', bx, 16);

      const rx = w * RECEIVER_X;
      const glow = k.valueDeliveredPct / 100;
      ctx.save();
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 4 + glow * 28;
      ctx.strokeStyle = '#10B981';
      ctx.globalAlpha = 0.25 + glow * 0.75;
      ctx.lineWidth = 3 + glow * 4;
      ctx.beginPath(); ctx.arc(rx, ey, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#A1A1AA';
      ctx.font = `600 ${w < 500 ? 8 : 11}px ${FONT}`;
      ctx.fillText('IMPACTO EN NEGOCIO (ROI)', Math.min(rx, w - 70), ey + 48);

      for (const q of particles) {
        ctx.globalAlpha = Math.max(0, q.alpha);
        ctx.fillStyle = COLORS[q.state];
        ctx.beginPath(); ctx.arc(q.x, q.y, q.radius, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min(3, Math.max(0.1, (now - last) / (1000 / 60)));
      last = now;
      time += dt;
      const p = paramsRef.current, k = kpisRef.current;
      const c = counters.current;
      for (const q of particles) {
        const r = stepParticle(q, p, k, time, w, h, dt);
        if (r) {
          c.evaluated++;
          if (r === 'corrupted') c.corrupted++;
          else if (r === 'blocked') c.blocked++;
          else c.healthy++;
        }
      }
      draw();
      frames++;
      if (now - lastAttr >= 200) { lastAttr = now; writeAttrs(); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full">
      <canvas ref={canvasRef} data-testid="canvas-particulas" className="block h-full w-full" />
    </div>
  );
}
