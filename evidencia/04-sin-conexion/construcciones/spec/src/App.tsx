import { useEffect, useRef, useState } from 'react';
import type { Controlador } from './engine/controlador.ts';
import { dibujar } from './render/dibujo.ts';
import { descargarTarjeta } from './share/card.ts';
import type { Fase } from './engine/runner.ts';

const UMBRAL_TOQUE = 20;
const IGNORAR_CLIC_TRAS_TOQUE_MS = 800;

export default function App({ ctl }: { ctl: Controlador }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [vista, setVista] = useState(() => {
    const e = ctl.estado();
    return { fase: e.fase as Fase, puntaje: e.puntaje, record: e.record };
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let ultimo = performance.now();

    const sincronizar = () => {
      const e = ctl.estado();
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round((cssW / 3) * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      dibujar(ctx, canvas.width, e);
      canvas.dataset.fase = e.fase;
      canvas.dataset.puntaje = String(e.puntaje);
      setVista((v) =>
        v.fase === e.fase && v.puntaje === e.puntaje && v.record === e.record
          ? v
          : { fase: e.fase, puntaje: e.puntaje, record: e.record },
      );
    };

    const frame = (ahora: number) => {
      const dt = ahora - ultimo;
      ultimo = ahora;
      if (!ctl.manual) ctl.avanzar(dt);
      sincronizar();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const alAbajo = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key;
      if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
        ev.preventDefault();
        if (!ev.repeat) { ctl.saltar(); sincronizar(); }
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        ev.preventDefault();
        ctl.agachaTeclado = true;
      } else if (k === 'p' || k === 'P' || k === 'Escape') {
        ev.preventDefault();
        if (!ev.repeat) { ctl.pausa(); sincronizar(); }
      }
    };
    const alSoltar = (ev: KeyboardEvent) => {
      const k = ev.key;
      if (k === 'ArrowDown' || k === 's' || k === 'S') ctl.agachaTeclado = false;
      if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') ev.preventDefault();
    };
    const alPerderFoco = () => {
      if (ctl.manual) return;
      ctl.pausarPorFoco();
      sincronizar();
    };
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'hidden') alPerderFoco();
    };

    let ultimoToque = -Infinity;
    let inicio: { x: number; y: number } | null = null;
    let movido = false;
    const tocar = (ev: TouchEvent) => {
      ev.preventDefault();
      ultimoToque = performance.now();
      if (ev.type === 'touchstart') {
        if (inicio || ev.touches.length > 1) { movido = true; return; }
        const t = ev.changedTouches[0];
        inicio = { x: t.clientX, y: t.clientY };
        movido = false;
      } else if (ev.type === 'touchmove') {
        if (!inicio) return;
        const t = ev.changedTouches[0];
        const dx = t.clientX - inicio.x;
        const dy = t.clientY - inicio.y;
        if (Math.hypot(dx, dy) > UMBRAL_TOQUE) movido = true;
        if (dy > UMBRAL_TOQUE) ctl.agachaToque = true;
      } else {
        if (ev.touches.length > 0) return;
        const fueToque = ev.type === 'touchend' && inicio !== null && !movido;
        ctl.agachaToque = false;
        inicio = null;
        movido = false;
        if (fueToque) { ctl.saltar(); sincronizar(); }
      }
    };
    const alClic = () => {
      if (performance.now() - ultimoToque < IGNORAR_CLIC_TRAS_TOQUE_MS) return;
      ctl.saltar();
      sincronizar();
    };

    window.addEventListener('keydown', alAbajo);
    window.addEventListener('keyup', alSoltar);
    window.addEventListener('blur', alPerderFoco);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    canvas.addEventListener('click', alClic);
    const opt = { passive: false } as const;
    canvas.addEventListener('touchstart', tocar, opt);
    canvas.addEventListener('touchmove', tocar, opt);
    canvas.addEventListener('touchend', tocar, opt);
    canvas.addEventListener('touchcancel', tocar, opt);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', alAbajo);
      window.removeEventListener('keyup', alSoltar);
      window.removeEventListener('blur', alPerderFoco);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      canvas.removeEventListener('click', alClic);
      canvas.removeEventListener('touchstart', tocar);
      canvas.removeEventListener('touchmove', tocar);
      canvas.removeEventListener('touchend', tocar);
      canvas.removeEventListener('touchcancel', tocar);
    };
  }, [ctl]);

  const fin = vista.fase === 'fin';
  return (
    <main className="app">
      <canvas
        ref={canvasRef}
        className="juego"
        data-testid="juego"
        data-fase={vista.fase}
        data-puntaje={vista.puntaje}
        aria-label="Juego Sin Conexión"
      />
      <div className="marcador">
        <span>Puntaje <b data-testid="puntaje">{vista.puntaje}</b></span>
        <span>Récord <b data-testid="record">{vista.record}</b></span>
      </div>
      <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      <div className="botones">
        <button
          type="button"
          data-testid="compartir"
          disabled={!fin}
          onClick={(ev) => {
            const e = ctl.estado();
            descargarTarjeta(e.puntaje, e.record, e.semilla);
            ev.currentTarget.blur();
          }}
        >
          Compartir puntaje
        </button>
        {fin && (
          <button
            type="button"
            data-testid="nueva-partida"
            onClick={(ev) => {
              ctl.nuevaPartida();
              ev.currentTarget.blur();
            }}
          >
            Nueva partida
          </button>
        )}
      </div>
    </main>
  );
}
