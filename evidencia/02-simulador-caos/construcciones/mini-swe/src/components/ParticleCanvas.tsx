import { useEffect, useRef } from 'react';
import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';
import {
  PARTICLE_COUNT,
  createParticles,
  emptyStats,
  stepParticles,
} from '../utils/chaosEngine';

interface Props {
  params: SimulationParams;
  kpis: LiveKPIs;
}

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const statsRef = useRef(emptyStats());
  const framesRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const sizeRef = useRef({ w: 0, h: 0 });

  const writeAttrs = () => {
    const c = canvasRef.current;
    if (!c) return;
    const s = statsRef.current;
    c.setAttribute('data-activas', String(particlesRef.current.length));
    c.setAttribute('data-frames', String(framesRef.current));
    c.setAttribute('data-evaluadas', String(s.evaluadas));
    c.setAttribute('data-corruptas', String(s.corruptas));
    c.setAttribute('data-bloqueadas', String(s.bloqueadas));
    c.setAttribute('data-sanas', String(s.sanas));
  };

  // Al cambiar parámetros: refs + reinicio de contadores en la lógica (no solo en la vista)
  useEffect(() => {
    paramsRef.current = params;
    kpisRef.current = kpis;
    statsRef.current = emptyStats();
    writeAttrs();
  }, [params, kpis]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      const first = sizeRef.current.w === 0;
      const prev = sizeRef.current;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      sizeRef.current = { w, h };
      if (first) {
        particlesRef.current = createParticles(w, h);
      } else {
        const sx = w / prev.w;
        const sy = h / prev.h;
        for (const p of particlesRef.current) {
          p.x *= sx;
          p.y *= sy;
        }
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let raf = 0;
    let time = 0;
    let lastAttr = 0;

    const draw = () => {
      const { w, h } = sizeRef.current;
      const dpr = window.devicePixelRatio || 1;
      const prm = paramsRef.current;
      const k = kpisRef.current;
      if (w > 0 && h > 0) {
        time += 1;
        stepParticles(particlesRef.current, prm, k, w, h, time, statsRef.current);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#09090B';
        ctx.fillRect(0, 0, w, h);
        ctx.textAlign = 'center';
        const small = w < 600;
        const fs = small ? 9 : 11;
        ctx.font = `600 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

        // Emisor
        const pulse = 1 + Math.sin(time * 0.08) * 0.12;
        ctx.beginPath();
        ctx.arc(w * 0.12, h / 2, 22 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = '#3F3F46';
        ctx.fill();
        ctx.fillStyle = '#A1A1AA';
        ctx.fillText('FUENTES DE DATOS', w * 0.12, h / 2 + 46);

        // Barrera
        const g = prm.dataGovernance / 100;
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 1 + g * 5;
        ctx.strokeStyle = `rgba(59,130,246,${0.15 + g * 0.85})`;
        ctx.beginPath();
        ctx.moveTo(w * 0.48, 20);
        ctx.lineTo(w * 0.48, h - 20);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#A1A1AA';
        ctx.fillText(small ? 'CAPA DE GOBERNANZA' : 'CAPA DE GOBERNANZA Y ARQUITECTURA', w * 0.48, 14);
        if (small) ctx.fillText('Y ARQUITECTURA', w * 0.48, h - 4);

        // Receptor
        const v = k.valueDeliveredPct / 100;
        ctx.save();
        ctx.shadowColor = '#10B981';
        ctx.shadowBlur = 4 + v * 36;
        ctx.strokeStyle = `rgba(16,185,129,${0.25 + v * 0.75})`;
        ctx.lineWidth = 3 + v * 5;
        ctx.beginPath();
        ctx.arc(w * 0.88, h / 2, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#A1A1AA';
        ctx.fillText('IMPACTO EN NEGOCIO (ROI)', Math.min(w * 0.88, w - 70), h / 2 + 56);

        // Partículas
        for (const p of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
          ctx.fillStyle =
            p.state === 'corrupted' ? '#EF4444' : p.state === 'blocked' ? '#F59E0B' : '#10B981';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        framesRef.current += 1;
      }
      const now = performance.now();
      if (now - lastAttr > 100) {
        lastAttr = now;
        writeAttrs();
      }
      raf = requestAnimationFrame(draw);
    };
    writeAttrs();
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-[360px] md:h-[460px] rounded-xl border border-[#27272A] bg-[#09090B] overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        data-activas={PARTICLE_COUNT}
        data-frames={0}
        data-evaluadas={0}
        data-corruptas={0}
        data-bloqueadas={0}
        data-sanas={0}
        className="block w-full h-full"
      />
    </div>
  );
}
