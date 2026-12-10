import { useEffect, useLayoutEffect, useRef } from "react";
import type { LiveKPIs, Particle, SimulationParams } from "../types/simulation";
import {
  BARRIER_X,
  COLOR_BLOCKED,
  COLOR_CORRUPTED,
  COLOR_HEALTHY,
  EMITTER_X,
  PARTICLE_COUNT,
  RECEIVER_X,
  createParticle,
  stepParticle,
} from "../utils/chaosEngine";

interface Props {
  params: SimulationParams;
  kpis: LiveKPIs;
  /** Se incrementa en cada acción del usuario sobre los parámetros (slider o preset). */
  epoch: number;
}

interface Counters {
  evaluadas: number;
  corruptas: number;
  bloqueadas: number;
  sanas: number;
}

const PUBLISH_MS = 250;

function stateColor(state: Particle["state"]): string {
  if (state === "corrupted") return COLOR_CORRUPTED;
  if (state === "blocked") return COLOR_BLOCKED;
  return COLOR_HEALTHY;
}

/** Dibuja líneas centradas manteniendo el texto dentro del canvas. */
function drawLabel(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  cx: number,
  y: number,
  width: number,
  color: string,
  fontPx: number,
): void {
  ctx.font = `600 ${fontPx}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, i) => {
    const half = ctx.measureText(line).width / 2;
    const x = Math.min(Math.max(cx, half + 4), width - half - 4);
    ctx.fillText(line, x, y + i * (fontPx + 3));
  });
}

export default function ParticleCanvas({ params, kpis, epoch }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Estado vivo leído por el loop (se actualiza en cada render, sin esperar a efectos).
  const paramsRef = useRef(params);
  const kpisRef = useRef(kpis);
  paramsRef.current = params;
  kpisRef.current = kpis;

  const countersRef = useRef<Counters>({ evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 });
  const framesRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);

  const publish = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c = countersRef.current;
    const d = canvas.dataset;
    d.activas = String(particlesRef.current.length);
    d.frames = String(framesRef.current);
    d.evaluadas = String(c.evaluadas);
    d.corruptas = String(c.corruptas);
    d.bloqueadas = String(c.bloqueadas);
    d.sanas = String(c.sanas);
  };

  // Al cambiar cualquier parámetro, los contadores se reinician en la lógica y en la interfaz.
  useLayoutEffect(() => {
    countersRef.current = { evaluadas: 0, corruptas: 0, bloqueadas: 0, sanas: 0 };
    publish();
  }, [params.aiHype, params.dataGovernance, params.alignment, epoch]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = container.getBoundingClientRect();
    const size = { w: rect.width || 800, h: rect.height || 400, dpr: window.devicePixelRatio || 1 };

    const applySize = (w: number, h: number) => {
      const dpr = window.devicePixelRatio || 1;
      if (w <= 0 || h <= 0) return;
      const sx = w / size.w;
      const sy = h / size.h;
      if (sx !== 1 || sy !== 1) {
        for (const p of particlesRef.current) {
          p.x *= sx;
          p.y *= sy;
        }
      }
      size.w = w;
      size.h = h;
      size.dpr = dpr;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
    };

    applySize(size.w, size.h);

    particlesRef.current = Array.from({ length: PARTICLE_COUNT }, () =>
      createParticle(size.w, size.h, Math.random, true),
    );
    framesRef.current = 0;
    publish();

    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr) applySize(cr.width, cr.height);
    });
    ro.observe(container);

    const onEvaluate = (state: Particle["state"]) => {
      const c = countersRef.current;
      c.evaluadas += 1;
      if (state === "corrupted") c.corruptas += 1;
      else if (state === "blocked") c.bloqueadas += 1;
      else c.sanas += 1;
    };

    let raf = 0;
    let last: number | null = null;
    let lastPublish = 0;
    let time = 0;

    const draw = () => {
      const { w, h, dpr } = size;
      const k = kpisRef.current;
      const prm = paramsRef.current;
      const G = prm.dataGovernance / 100;
      const V = k.valueDeliveredPct / 100;
      const small = w < 560;
      const fontPx = small ? 9 : 11;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, w, h);

      // Nodo emisor
      const ex = w * EMITTER_X;
      const ey = h / 2;
      const pulse = 16 + Math.sin(time * 0.08) * 3;
      ctx.beginPath();
      ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
      ctx.fillStyle = "#3F3F46";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(161,161,170,0.5)";
      ctx.stroke();
      drawLabel(ctx, ["FUENTES", "DE DATOS"], ex, h - 8 - (fontPx + 3), w, "#A1A1AA", fontPx);

      // Barrera de gobernanza
      const bx = w * BARRIER_X;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1 + G * 5;
      ctx.strokeStyle = `rgba(96,165,250,${(0.12 + G * 0.88).toFixed(3)})`;
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, h);
      ctx.stroke();
      ctx.restore();
      drawLabel(
        ctx,
        ["CAPA DE GOBERNANZA", "Y ARQUITECTURA"],
        bx,
        16,
        w,
        `rgba(147,197,253,${(0.55 + G * 0.45).toFixed(3)})`,
        fontPx,
      );

      // Nodo receptor
      const rx = w * RECEIVER_X;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rx, h / 2, 26, 0, Math.PI * 2);
      ctx.shadowColor = COLOR_HEALTHY;
      ctx.shadowBlur = 4 + V * 36;
      ctx.lineWidth = 2 + V * 5;
      ctx.strokeStyle = `rgba(16,185,129,${(0.25 + V * 0.75).toFixed(3)})`;
      ctx.stroke();
      ctx.restore();
      drawLabel(ctx, ["IMPACTO EN NEGOCIO", "(ROI)"], rx, h - 8 - (fontPx + 3), w, "#A1A1AA", fontPx);

      // Partículas
      for (const p of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = stateColor(p.state);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (ts: number) => {
      const dt = last === null ? 1 : Math.min(3, Math.max(0, (ts - last) / (1000 / 60)));
      last = ts;
      time += dt;

      const env = {
        width: size.w,
        height: size.h,
        params: paramsRef.current,
        kpis: kpisRef.current,
        time,
        dt,
        onEvaluate,
      };
      for (const p of particlesRef.current) stepParticle(p, env);

      draw();
      framesRef.current += 1;

      if (ts - lastPublish >= PUBLISH_MS) {
        lastPublish = ts;
        publish();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-[340px] w-full overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B] sm:h-[440px]">
      <canvas
        ref={canvasRef}
        data-testid="canvas-particulas"
        data-activas={PARTICLE_COUNT}
        data-frames={0}
        data-evaluadas={0}
        data-corruptas={0}
        data-bloqueadas={0}
        data-sanas={0}
        aria-label="Simulación de partículas: decisiones de negocio fluyendo o colapsando"
        role="img"
        className="block h-full w-full"
      />
    </div>
  );
}
