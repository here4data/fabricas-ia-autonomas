import { useEffect, useRef } from 'react';
import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';
import {
  BARRIER_X,
  EMITTER_X,
  PARTICLE_COUNT,
  RECEIVER_X,
  STATE_COLORS,
  createParticles,
  emptyCounters,
  stepParticles,
} from '../utils/chaosEngine';
import type { EvalCounters } from '../utils/chaosEngine';

interface Props {
  params: SimulationParams;
  kpis: LiveKPIs;
}

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const countersRef = useRef<EvalCounters>(emptyCounters());
  const framesRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const publishRef = useRef<() => void>(() => {});

  paramsRef.current = params;
  kpisRef.current = kpis;

  // Al cambiar cualquier parámetro, los contadores de evaluación vuelven a 0 en la lógica
  useEffect(() => {
    countersRef.current = emptyCounters();
    publishRef.current();
  }, [params.aiHype, params.dataGovernance, params.alignment]);

  useEffect(() => {
    const container = containerRef.current as HTMLDivElement;
    const canvas = canvasRef.current as HTMLCanvasElement;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    let width = 0;
    let height = 0;
    let time = 0;
    let last = performance.now();
    let raf = 0;
    let lastPublish = 0;
    framesRef.current = 0;
    countersRef.current = emptyCounters();

    const publish = () => {
      const c = countersRef.current;
      canvas.setAttribute('data-activas', String(particlesRef.current.length));
      canvas.setAttribute('data-frames', String(framesRef.current));
      canvas.setAttribute('data-evaluadas', String(c.evaluadas));
      canvas.setAttribute('data-corruptas', String(c.corruptas));
      canvas.setAttribute('data-bloqueadas', String(c.bloqueadas));
      canvas.setAttribute('data-sanas', String(c.sanas));
    };
    publishRef.current = publish;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particlesRef.current.length === 0) {
        particlesRef.current = createParticles(w, h);
      } else {
        for (const p of particlesRef.current) {
          p.x = (p.x / (width || w)) * w;
          p.y = (p.y / (height || h)) * h;
        }
      }
      width = w;
      height = h;
    };

    const draw = () => {
      const k = kpisRef.current;
      const p = paramsRef.current;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, width, height);
      ctx.textAlign = 'center';
      const fs = Math.max(9, Math.min(12, width / 60));
      ctx.font = `600 ${fs}px system-ui, sans-serif`;

      // Nodo emisor
      const ex = width * EMITTER_X;
      const pulse = 1 + Math.sin(time * 0.08) * 0.12;
      ctx.beginPath();
      ctx.arc(ex, height / 2, Math.min(28, width * 0.05) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = '#3F3F46';
      ctx.fill();
      ctx.fillStyle = '#A1A1AA';
      ctx.fillText('FUENTES DE DATOS', ex, height / 2 + Math.min(28, width * 0.05) + fs + 6);

      // Barrera de gobernanza
      const bx = width * BARRIER_X;
      const g = p.dataGovernance / 100;
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1 + g * 5;
      ctx.strokeStyle = `rgba(59,130,246,${0.15 + g * 0.85})`;
      ctx.beginPath();
      ctx.moveTo(bx, 24);
      ctx.lineTo(bx, height - 24);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#A1A1AA';
      ctx.fillText('CAPA DE GOBERNANZA Y ARQUITECTURA', bx, 16);

      // Nodo receptor
      const rx = width * RECEIVER_X;
      const glow = k.valueDeliveredPct / 100;
      const rr = Math.min(32, width * 0.055);
      ctx.save();
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 4 + glow * 28;
      ctx.lineWidth = 3 + glow * 3;
      ctx.strokeStyle = `rgba(16,185,129,${0.25 + glow * 0.75})`;
      ctx.beginPath();
      ctx.arc(rx, height / 2, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#A1A1AA';
      const roiLabel = 'IMPACTO EN NEGOCIO (ROI)';
      const roiHalf = ctx.measureText(roiLabel).width / 2;
      const roiX = Math.max(roiHalf + 4, Math.min(rx, width - roiHalf - 4));
      ctx.fillText(roiLabel, roiX, height / 2 + rr + fs + 8);

      // Partículas
      for (const pt of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.alpha));
        ctx.fillStyle = STATE_COLORS[pt.state];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min(3, Math.max(0, (now - last) / (1000 / 60)));
      last = now;
      time += dt;
      stepParticles(
        particlesRef.current,
        paramsRef.current,
        kpisRef.current,
        width,
        height,
        time,
        dt,
        countersRef.current,
      );
      draw();
      framesRef.current++;
      if (now - lastPublish >= 200) {
        lastPublish = now;
        publish();
      }
      raf = requestAnimationFrame(loop);
    };

    resize();
    publish();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-[320px] sm:h-[420px] lg:h-[520px] rounded-xl border border-[#27272A] bg-[#09090B] overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        data-activas={PARTICLE_COUNT}
        data-frames="0"
        data-evaluadas="0"
        data-corruptas="0"
        data-bloqueadas="0"
        data-sanas="0"
        className="block w-full h-full"
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
