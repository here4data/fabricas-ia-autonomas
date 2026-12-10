import { useEffect, useRef } from 'react';
import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';
import {
  BARRIER_X,
  PARTICLE_COUNT,
  SOURCE_X,
  TARGET_X,
  createCounters,
  createParticle,
  resetCounters,
  stepParticle,
} from '../utils/chaosEngine';

interface Props {
  params: SimulationParams;
  kpis: LiveKPIs;
}

const COLORS = { healthy: '#10B981', corrupted: '#EF4444', blocked: '#F59E0B' } as const;

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const countersRef = useRef(createCounters());
  const framesRef = useRef(0);

  // Reinicio lógico de contadores al cambiar parámetros (no solo en los atributos).
  useEffect(() => {
    paramsRef.current = params;
    kpisRef.current = kpis;
    resetCounters(countersRef.current);
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.dataset.evaluadas = '0';
      canvas.dataset.corruptas = '0';
      canvas.dataset.bloqueadas = '0';
      canvas.dataset.sanas = '0';
    }
  }, [params, kpis]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = Math.max(1, container.clientWidth);
    let h = Math.max(1, container.clientHeight);
    const applySize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    applySize();

    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => createParticle(w, h, true));

    const ro = new ResizeObserver(() => {
      const nw = Math.max(1, container.clientWidth);
      const nh = Math.max(1, container.clientHeight);
      if (nw === w && nh === h) return;
      const sx = nw / w;
      const sy = nh / h;
      for (const p of particles) {
        p.x *= sx;
        p.y *= sy;
      }
      w = nw;
      h = nh;
      applySize();
    });
    ro.observe(container);

    let raf = 0;
    let last = performance.now();
    let lastDump = 0;
    let time = 0;

    const dump = () => {
      const c = countersRef.current;
      canvas.dataset.activas = String(particles.length);
      canvas.dataset.frames = String(framesRef.current);
      canvas.dataset.evaluadas = String(c.evaluadas);
      canvas.dataset.corruptas = String(c.corruptas);
      canvas.dataset.bloqueadas = String(c.bloqueadas);
      canvas.dataset.sanas = String(c.sanas);
    };

    const draw = (now: number) => {
      const dt = Math.min(3, Math.max(0, (now - last) / 16.667));
      last = now;
      time += dt;
      framesRef.current++;
      const prm = paramsRef.current;
      const k = kpisRef.current;

      for (const p of particles) stepParticle(p, prm, k, w, h, time, dt, countersRef.current);

      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, w, h);

      const small = w < 520;
      const fs = small ? 7 : 11;
      ctx.font = `600 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = 'center';

      // Nodo emisor
      const pulse = 1 + Math.sin(time * 0.08) * 0.08;
      ctx.fillStyle = '#3F3F46';
      ctx.beginPath();
      ctx.arc(w * SOURCE_X, h * 0.5, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A1A1AA';
      ctx.fillText('FUENTES DE DATOS', w * SOURCE_X, h * 0.5 + 36);

      // Barrera
      const g = prm.dataGovernance / 100;
      ctx.strokeStyle = `rgba(59,130,246,${0.15 + g * 0.85})`;
      ctx.lineWidth = 1 + g * 5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(w * BARRIER_X, 0);
      ctx.lineTo(w * BARRIER_X, h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#A1A1AA';
      ctx.fillText('CAPA DE GOBERNANZA Y ARQUITECTURA', w * BARRIER_X, 16);

      // Nodo receptor
      const v = k.valueDeliveredPct / 100;
      ctx.save();
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 4 + v * 28;
      ctx.strokeStyle = `rgba(16,185,129,${0.25 + v * 0.75})`;
      ctx.lineWidth = 3 + v * 3;
      ctx.beginPath();
      ctx.arc(w * TARGET_X, h * 0.5, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#A1A1AA';
      const roiLabel = 'IMPACTO EN NEGOCIO (ROI)';
      ctx.fillText(roiLabel, Math.min(w * TARGET_X, w - ctx.measureText(roiLabel).width / 2 - 2), h * 0.5 + 44);

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = COLORS[p.state];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (lastDump === 0 || now - lastDump >= 250) {
        lastDump = now;
        dump();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-[360px] w-full overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B] lg:h-[480px]">
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        data-activas={PARTICLE_COUNT}
        data-frames={0}
        data-evaluadas={0}
        data-corruptas={0}
        data-bloqueadas={0}
        data-sanas={0}
        className="block h-full w-full"
      />
    </div>
  );
}
