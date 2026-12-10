import { useEffect, useRef } from 'react';
import type { LiveKPIs, Particle, SimulationParams } from '../types/simulation';
import { PARTICLE_COUNT, spawnParticle, stepParticle } from '../utils/chaosEngine';

interface Props { params: SimulationParams; kpis: LiveKPIs }

const COLORS = { healthy: '#10B981', corrupted: '#EF4444', blocked: '#F59E0B' };

export default function ParticleCanvas({ params, kpis }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const live = useRef({ params, kpis });
  const stats = useRef({ evaluated: 0, corrupted: 0, blocked: 0, healthy: 0 });
  useEffect(() => {
    live.current = { params, kpis };
    stats.current = { evaluated: 0, corrupted: 0, blocked: 0, healthy: 0 };
  }, [params, kpis]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = wrap.clientWidth;
      height = wrap.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) particles = Array.from({ length: PARTICLE_COUNT }, () => spawnParticle(width, height, true));
    };
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    resize();
    let frame = 0;
    let raf = 0;
    let lastAttr = 0;
    const loop = (now: number) => {
      frame += 1;
      const { params: p, kpis: k } = live.current;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = `rgba(250,250,250,${0.15 + (p.dataGovernance / 100) * 0.6})`;
      ctx.lineWidth = 1 + (p.dataGovernance / 100) * 4;
      ctx.beginPath();
      ctx.moveTo(width * 0.48, height * 0.1);
      ctx.lineTo(width * 0.48, height * 0.9);
      ctx.stroke();
      ctx.restore();
      const pulse = 18 + Math.sin(frame * 0.08) * 4;
      ctx.fillStyle = '#3F3F46';
      ctx.beginPath(); ctx.arc(width * 0.12, height / 2, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(16,185,129,${0.25 + k.valueDeliveredPct / 130})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(width * 0.88, height / 2, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FUENTES DE DATOS', width * 0.12, height / 2 + 44);
      ctx.fillText('CAPA DE GOBERNANZA Y ARQUITECTURA', width * 0.48, height * 0.1 - 8);
      ctx.fillText('IMPACTO EN NEGOCIO (ROI)', width * 0.88, height / 2 + 44);
      for (const particle of particles) {
        const outcome = stepParticle(particle, p, k, width, height, frame);
        if (outcome) {
          stats.current.evaluated += 1;
          stats.current[outcome === 'corrupted' ? 'corrupted' : outcome === 'blocked' ? 'blocked' : 'healthy'] += 1;
        }
        ctx.globalAlpha = Math.max(0, particle.alpha);
        ctx.fillStyle = COLORS[particle.state];
        ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (now - lastAttr > 250) {
        lastAttr = now;
        const s = stats.current;
        canvas.dataset.activas = String(particles.length);
        canvas.dataset.frames = String(frame);
        canvas.dataset.evaluadas = String(s.evaluated);
        canvas.dataset.corruptas = String(s.corrupted);
        canvas.dataset.bloqueadas = String(s.blocked);
        canvas.dataset.sanas = String(s.healthy);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); };
  }, []);

  return (
    <div ref={wrapRef} className="w-full h-[320px] lg:h-[480px] rounded-xl bg-[#18181B] border border-[#27272A] overflow-hidden">
      <canvas ref={canvasRef} data-testid="canvas-particulas" className="block" />
    </div>
  );
}
