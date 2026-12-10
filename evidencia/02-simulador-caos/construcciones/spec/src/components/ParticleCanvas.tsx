import { useEffect, useLayoutEffect, useRef } from "react";
import type { LiveKPIs, Particle, SimulationParams } from "../types/simulation";
import {
  BARRIER_X,
  COLORS,
  EMITTER_X,
  PARTICLE_COUNT,
  RECEIVER_X,
  createParticle,
  stepParticle,
} from "../utils/chaosEngine";

interface Props {
  params: SimulationParams;
  kpis: LiveKPIs;
}

interface Counters {
  evaluadas: number;
  corruptas: number;
  bloqueadas: number;
  sanas: number;
}

const zeroCounters = (): Counters => ({ evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 });

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const countersRef = useRef<Counters>(zeroCounters());
  const framesRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const sizeRef = useRef({ w: 800, h: 500 });

  const publish = () => {
    const el = canvasRef.current;
    if (!el) return;
    const c = countersRef.current;
    el.setAttribute("data-activas", String(particlesRef.current.length));
    el.setAttribute("data-frames", String(framesRef.current));
    el.setAttribute("data-evaluadas", String(c.evaluadas));
    el.setAttribute("data-corruptas", String(c.corruptas));
    el.setAttribute("data-bloqueadas", String(c.bloqueadas));
    el.setAttribute("data-sanas", String(c.sanas));
  };

  // Los parámetros nuevos reinician los contadores de evaluación en la lógica.
  useLayoutEffect(() => {
    paramsRef.current = params;
    kpisRef.current = kpis;
    countersRef.current = zeroCounters();
    publish();
  }, [params, kpis]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const container = containerRef.current!;
    const ctx = canvas.getContext("2d")!;
    framesRef.current = 0;

    const { w, h } = sizeRef.current;
    particlesRef.current = Array.from({ length: PARTICLE_COUNT }, () => createParticle(w, h));

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const nw = Math.max(1, Math.floor(rect.width));
      const nh = Math.max(1, Math.floor(rect.height));
      const dpr = window.devicePixelRatio || 1;
      const prev = sizeRef.current;
      if (nw !== prev.w || nh !== prev.h) {
        for (const p of particlesRef.current) {
          p.x *= nw / prev.w;
          p.y *= nh / prev.h;
        }
        sizeRef.current = { w: nw, h: nh };
      }
      canvas.width = Math.floor(nw * dpr);
      canvas.height = Math.floor(nh * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let raf = 0;
    let last = performance.now();
    let time = 0;
    let lastPublish = 0;

    const draw = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const { w, h } = sizeRef.current;
      const prm = paramsRef.current;
      const kp = kpisRef.current;
      const k = Math.min(3, Math.max(0.1, (now - last) / (1000 / 60)));
      last = now;
      time += k;

      for (const p of particlesRef.current) {
        const res = stepParticle(p, kp, prm, w, h, time, k);
        if (res) {
          const c = countersRef.current;
          c.evaluadas++;
          if (res === "corrupted") c.corruptas++;
          else if (res === "blocked") c.bloqueadas++;
          else c.sanas++;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, w, h);

      const fs = Math.max(9, Math.min(12, w / 55));
      ctx.font = `600 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = "center";

      // Emisor
      const ex = w * EMITTER_X;
      const pulse = 1 + Math.sin(time * 0.08) * 0.08;
      ctx.fillStyle = "#3F3F46";
      ctx.beginPath();
      ctx.arc(ex, h / 2, Math.min(34, w * 0.05) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("FUENTES DE DATOS", ex, h / 2 + Math.min(34, w * 0.05) + fs + 6);

      // Barrera
      const bx = w * BARRIER_X;
      const g = prm.dataGovernance / 100;
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = `rgba(59,130,246,${0.15 + g * 0.85})`;
      ctx.lineWidth = 1 + g * 5;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, h);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("CAPA DE GOBERNANZA Y ARQUITECTURA", bx, fs + 6, w * 0.4);

      // Receptor
      const rx = w * RECEIVER_X;
      const v = kp.valueDeliveredPct / 100;
      const rr = Math.min(40, w * 0.06);
      ctx.save();
      ctx.shadowColor = COLORS.healthy;
      ctx.shadowBlur = 4 + v * 36;
      ctx.strokeStyle = `rgba(16,185,129,${0.25 + v * 0.75})`;
      ctx.lineWidth = 3 + v * 5;
      ctx.beginPath();
      ctx.arc(rx, h / 2, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("IMPACTO EN NEGOCIO (ROI)", Math.min(rx, w - w * 0.1), h / 2 + rr + fs + 10, w * 0.22);

      // Partículas
      for (const p of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = COLORS[p.state];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      framesRef.current++;
      if (now - lastPublish > 200) {
        lastPublish = now;
        publish();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    publish();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-[320px] sm:h-[420px] lg:h-[480px] rounded-xl overflow-hidden border border-[#27272A] bg-[#09090B]">
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        data-activas={PARTICLE_COUNT}
        data-frames={0}
        data-evaluadas={0}
        data-corruptas={0}
        data-bloqueadas={0}
        data-sanas={0}
        className="absolute inset-0 w-full h-full block"
      />
    </div>
  );
}
