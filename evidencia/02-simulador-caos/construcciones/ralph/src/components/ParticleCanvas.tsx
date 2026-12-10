import { useEffect, useRef } from "react";
import type { LiveKPIs, Particle, SimulationParams } from "../types/simulation";
import {
  BARRIER_X,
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

const COLORS = { healthy: "#10B981", corrupted: "#EF4444", blocked: "#F59E0B" } as const;

export default function ParticleCanvas({ params, kpis }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  const countersRef = useRef<Counters>({ evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 });
  const paramsKeyRef = useRef(`${params.aiHype}|${params.dataGovernance}|${params.alignment}`);
  const framesRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);

  // Los refs se sincronizan en el render: la lógica ve los nuevos parámetros y los contadores
  // de evaluación se reinician al instante, no solo lo que se muestra.
  paramsRef.current = params;
  kpisRef.current = kpis;
  const key = `${params.aiHype}|${params.dataGovernance}|${params.alignment}`;
  if (key !== paramsKeyRef.current) {
    paramsKeyRef.current = key;
    countersRef.current = { evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 };
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      dpr = window.devicePixelRatio || 1;
      const oldW = width;
      const oldH = height;
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      if (particlesRef.current.length === 0) {
        particlesRef.current = Array.from({ length: PARTICLE_COUNT }, () => createParticle(w, h, true));
      } else if (oldW > 0 && oldH > 0) {
        for (const p of particlesRef.current) {
          p.x = (p.x / oldW) * w;
          p.y = (p.y / oldH) * h;
        }
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const publish = () => {
      const c = countersRef.current;
      canvas.setAttribute("data-activas", String(particlesRef.current.length));
      canvas.setAttribute("data-frames", String(framesRef.current));
      canvas.setAttribute("data-evaluadas", String(c.evaluadas));
      canvas.setAttribute("data-corruptas", String(c.corruptas));
      canvas.setAttribute("data-bloqueadas", String(c.bloqueadas));
      canvas.setAttribute("data-sanas", String(c.sanas));
    };

    let raf = 0;
    let last = performance.now();
    let lastPublish = 0;
    let time = 0;

    const drawScene = () => {
      const k = kpisRef.current;
      const p = paramsRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, width, height);

      const fs = Math.max(9, Math.min(12, width / 60));
      ctx.font = `600 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = "center";

      // Emisor
      const ex = width * EMITTER_X;
      const pulse = 1 + 0.12 * Math.sin(time * 0.08);
      ctx.fillStyle = "#3F3F46";
      ctx.beginPath();
      ctx.arc(ex, height / 2, Math.min(26, width * 0.045) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("FUENTES DE DATOS", ex, height / 2 + Math.min(26, width * 0.045) + fs + 6);

      // Barrera
      const bx = width * BARRIER_X;
      const g = p.dataGovernance / 100;
      ctx.save();
      ctx.strokeStyle = `rgba(59,130,246,${0.15 + g * 0.85})`;
      ctx.lineWidth = 1 + g * 5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, height);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#A1A1AA";
      ctx.fillText("CAPA DE GOBERNANZA", bx, fs + 6);
      ctx.fillText("Y ARQUITECTURA", bx, fs * 2 + 8);

      // Receptor
      const rx = width * RECEIVER_X;
      const glow = k.valueDeliveredPct / 100;
      ctx.save();
      ctx.shadowColor = "#10B981";
      ctx.shadowBlur = 4 + glow * 36;
      ctx.strokeStyle = `rgba(16,185,129,${0.25 + glow * 0.75})`;
      ctx.lineWidth = 3 + glow * 3;
      ctx.beginPath();
      ctx.arc(rx, height / 2, Math.min(34, width * 0.06), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#A1A1AA";
      const ly = height / 2 + Math.min(34, width * 0.06) + fs + 6;
      const half = ctx.measureText("IMPACTO EN NEGOCIO").width / 2;
      const lx = Math.max(half + 4, Math.min(rx, width - half - 4));
      ctx.fillText("IMPACTO EN NEGOCIO", lx, ly);
      ctx.fillText("(ROI)", lx, ly + fs + 2);

      // Partículas
      for (const q of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, Math.min(1, q.alpha));
        ctx.fillStyle = COLORS[q.state];
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const frames = Math.min(3, Math.max(0.1, (now - last) / (1000 / 60)));
      last = now;
      time += frames;
      const c = countersRef.current;
      for (const q of particlesRef.current) {
        const res = stepParticle(q, paramsRef.current, kpisRef.current, time, width, height, frames);
        if (res) {
          c.evaluadas++;
          if (res === "corrupted") c.corruptas++;
          else if (res === "blocked") c.bloqueadas++;
          else c.sanas++;
        }
      }
      drawScene();
      framesRef.current++;
      if (now - lastPublish >= 200) {
        lastPublish = now;
        publish();
      }
      raf = requestAnimationFrame(tick);
    };
    publish();
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[280px] overflow-hidden rounded-xl">
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        data-activas={PARTICLE_COUNT}
        data-frames={0}
        data-evaluadas={0}
        data-corruptas={0}
        data-bloqueadas={0}
        data-sanas={0}
        className="block"
      />
    </div>
  );
}
