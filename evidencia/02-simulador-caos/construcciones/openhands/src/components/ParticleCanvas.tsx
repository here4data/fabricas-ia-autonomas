import { useEffect, useRef } from "react";
import type { LiveKPIs, Particle, SimulationParams } from "../types/simulation";
import {
  BARRIER_X,
  SOURCE_X,
  TARGET_X,
  createParticles,
  stepParticle,
} from "../utils/chaosEngine";

interface Props {
  params: SimulationParams;
  kpis: LiveKPIs;
}

const COLORS = { healthy: "#10B981", corrupted: "#EF4444", blocked: "#F59E0B" } as const;

interface Counters {
  evaluadas: number;
  corruptas: number;
  bloqueadas: number;
  sanas: number;
}

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const counters = useRef<Counters>({ evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 });

  paramsRef.current = params;
  kpisRef.current = kpis;

  // Al cambiar cualquier parámetro, los contadores de evaluación vuelven a 0 (en la lógica).
  useEffect(() => {
    counters.current = { evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 };
    const c = canvasRef.current;
    if (c) {
      c.dataset.evaluadas = "0";
      c.dataset.corruptas = "0";
      c.dataset.bloqueadas = "0";
      c.dataset.sanas = "0";
    }
  }, [params]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const container = containerRef.current!;
    const ctx = canvas.getContext("2d")!;
    let width = 0;
    let height = 0;
    let dpr = window.devicePixelRatio || 1;
    let particles: Particle[] = [];
    let time = 0;
    let frames = 0;
    let last = performance.now();
    let lastPublish = 0;
    let raf = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      if (particles.length) {
        const sx = w / (width || w);
        const sy = h / (height || h);
        for (const p of particles) {
          p.x *= sx;
          p.y *= sy;
        }
      }
      width = w;
      height = h;
      if (!particles.length) particles = createParticles(width, height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const publish = () => {
      const c = counters.current;
      canvas.dataset.activas = String(particles.length);
      canvas.dataset.frames = String(frames);
      canvas.dataset.evaluadas = String(c.evaluadas);
      canvas.dataset.corruptas = String(c.corruptas);
      canvas.dataset.bloqueadas = String(c.bloqueadas);
      canvas.dataset.sanas = String(c.sanas);
    };

    const draw = (now: number) => {
      const k = kpisRef.current;
      const p = paramsRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, width, height);

      const small = width < 600;
      const font = small ? 9 : 11;
      ctx.font = `600 ${font}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = "center";

      // Emisor
      const sx = width * SOURCE_X;
      const cy = height * 0.5;
      const pulse = 1 + Math.sin(now / 400) * 0.08;
      ctx.beginPath();
      ctx.arc(sx, cy, 22 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = "#3F3F46";
      ctx.fill();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("FUENTES DE DATOS", sx, cy + 42);

      // Barrera
      const bx = width * BARRIER_X;
      const g = p.dataGovernance / 100;
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1 + g * 5;
      ctx.strokeStyle = `rgba(161,161,170,${0.2 + g * 0.8})`;
      ctx.beginPath();
      ctx.moveTo(bx, height * 0.08);
      ctx.lineTo(bx, height * 0.92);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#A1A1AA";
      const barrierLabel = "CAPA DE GOBERNANZA Y ARQUITECTURA";
      ctx.save();
      let fs = font;
      const maxW = Math.min(width - 8, 2 * Math.min(bx, width - bx) - 4);
      while (fs > 5 && ctx.measureText(barrierLabel).width > maxW) {
        fs -= 0.5;
        ctx.font = ctx.font.replace(/[\d.]+px/, `${fs}px`);
      }
      ctx.fillText(barrierLabel, bx, height * 0.05 + 4);
      ctx.restore();

      // Receptor
      const tx = width * TARGET_X;
      const glow = k.valueDeliveredPct / 100;
      ctx.save();
      ctx.shadowColor = "#10B981";
      ctx.shadowBlur = 4 + glow * 28;
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(16,185,129,${0.25 + glow * 0.75})`;
      ctx.beginPath();
      ctx.arc(tx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("IMPACTO EN NEGOCIO (ROI)", Math.min(tx, width - 60), cy + 48);

      // Partículas
      for (const q of particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, q.alpha));
        ctx.fillStyle = COLORS[q.state];
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min(3, Math.max(0.1, (now - last) / (1000 / 60)));
      last = now;
      time += dt;
      const p = paramsRef.current;
      const k = kpisRef.current;
      const c = counters.current;
      for (const q of particles) {
        const r = stepParticle(q, p, k, time, dt, width, height);
        if (r) {
          c.evaluadas++;
          if (r === "corrupted") c.corruptas++;
          else if (r === "blocked") c.bloqueadas++;
          else c.sanas++;
        }
      }
      draw(now);
      frames++;
      if (now - lastPublish >= 200 || frames === 1) {
        lastPublish = now;
        publish();
      }
      raf = requestAnimationFrame(loop);
    };
    publish();
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-[320px] w-full overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B] sm:h-[420px]">
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        className="absolute inset-0 h-full w-full"
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}
