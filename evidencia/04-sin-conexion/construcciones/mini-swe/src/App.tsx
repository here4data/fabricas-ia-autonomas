import { useEffect, useRef, useState } from 'react';
import { Control, leerSemilla } from './control';
import { copiarEstado } from './engine/runner';
import type { Entrada, Estado, Fase } from './engine/runner';
import { ALTO, ANCHO, dibujar } from './render/escena';
import { descargarTarjeta } from './share/card';

declare global {
  interface Window {
    __juego?: {
      estado(): Estado;
      paso(ms: number, entrada?: Entrada): void;
      tecla(nombre: string): void;
    };
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const puntajeRef = useRef<HTMLSpanElement>(null);
  const recordRef = useRef<HTMLSpanElement>(null);
  const controlRef = useRef<Control | null>(null);
  const [fase, setFase] = useState<Fase>('inicio');

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const manual = new URLSearchParams(window.location.search).get('manual') === '1';
    const control = new Control(leerSemilla(window.location.search), manual);
    controlRef.current = control;
    let faseVista: Fase = control.estado.fase;
    let textoPuntaje = '';
    let textoRecord = '';

    const sincronizar = () => {
      const e = control.estado;
      if (e.fase !== faseVista) {
        faseVista = e.fase;
        setFase(e.fase);
      }
      canvas.dataset.fase = e.fase;
      canvas.dataset.puntaje = String(e.puntaje);
      const tp = `Puntaje ${e.puntaje}`;
      if (tp !== textoPuntaje && puntajeRef.current) {
        textoPuntaje = tp;
        puntajeRef.current.textContent = tp;
      }
      const tr = `Récord ${e.record}`;
      if (tr !== textoRecord && recordRef.current) {
        textoRecord = tr;
        recordRef.current.textContent = tr;
      }
    };

    const saltar = () => {
      control.accionSaltar();
      sincronizar();
    };
    const pausa = () => {
      control.accionPausa();
      sincronizar();
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key;
      if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
        ev.preventDefault();
        if (!ev.repeat) saltar();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        ev.preventDefault();
        control.agacharTeclado = true;
      } else if (k === 'p' || k === 'P' || k === 'Escape') {
        if (!ev.repeat) {
          ev.preventDefault();
          pausa();
        }
      }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      const k = ev.key;
      if (k === 'ArrowDown' || k === 's' || k === 'S') control.agacharTeclado = false;
    };
    const onBlur = () => {
      control.perderFoco();
      sincronizar();
    };
    const onVisibilidad = () => {
      if (document.hidden) onBlur();
    };

    // Toque: se atiende con eventos touch (preventDefault evita el click emulado);
    // el ratón usa solo click. Una pulsación nunca cuenta dos veces.
    let ultimoToque = -1e9;
    let toque: { x: number; y: number; movido: boolean } | null = null;
    const onTouchStart = (ev: TouchEvent) => {
      ev.preventDefault();
      ultimoToque = performance.now();
      if (toque) return;
      const t = ev.changedTouches[0];
      toque = { x: t.clientX, y: t.clientY, movido: false };
    };
    const onTouchMove = (ev: TouchEvent) => {
      ev.preventDefault();
      ultimoToque = performance.now();
      if (!toque) return;
      const t = ev.changedTouches[0];
      const dx = t.clientX - toque.x;
      const dy = t.clientY - toque.y;
      if (Math.hypot(dx, dy) > 20) toque.movido = true;
      if (dy > 20) control.agacharToque = true;
    };
    const finToque = (ev: TouchEvent, cancelado: boolean) => {
      ev.preventDefault();
      ultimoToque = performance.now();
      const t = toque;
      toque = null;
      control.agacharToque = false;
      if (t && !t.movido && !cancelado) saltar();
    };
    const onTouchEnd = (ev: TouchEvent) => finToque(ev, false);
    const onTouchCancel = (ev: TouchEvent) => finToque(ev, true);
    const onClick = () => {
      if (performance.now() - ultimoToque < 700) return;
      saltar();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilidad);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchCancel, { passive: false });
    canvas.addEventListener('click', onClick);

    window.__juego = {
      estado: () => copiarEstado(control.estado),
      paso: (ms, entrada) => {
        if (!manual) return;
        control.avanzar(ms, entrada);
        sincronizar();
      },
      tecla: (nombre) => {
        if (!manual) return;
        if (nombre === 'saltar') saltar();
        else if (nombre === 'pausa') pausa();
      },
    };

    let ultimo = performance.now();
    let raf = 0;
    const frame = (ahora: number) => {
      if (!manual) {
        if (control.estado.fase === 'jugando') {
          control.avanzar(Math.min(ahora - ultimo, 250));
        }
        ultimo = ahora;
      }
      const dpr = window.devicePixelRatio || 1;
      const cw = canvas.clientWidth;
      const w = Math.max(1, Math.round(cw * dpr));
      const h = Math.max(1, Math.round((cw / 3) * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      dibujar(ctx, canvas.width / ANCHO, control.estado, ahora / 1000);
      sincronizar();
      raf = requestAnimationFrame(frame);
    };
    sincronizar();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilidad);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchCancel);
      canvas.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <main className="app">
      <canvas
        ref={canvasRef}
        data-testid="juego"
        data-fase="inicio"
        data-puntaje="0"
        width={ANCHO}
        height={Math.round(ALTO)}
      />
      <div className="marcador">
        <span ref={puntajeRef}>Puntaje 0</span>
        <span ref={recordRef} data-testid="record">
          Récord 0
        </span>
      </div>
      <div className="acciones">
        {fase === 'fin' && (
          <button
            type="button"
            data-testid="nueva-partida"
            onClick={(ev) => {
              ev.currentTarget.blur();
              controlRef.current?.nuevaPartida();
              setFase('jugando');
            }}
          >
            Nueva partida
          </button>
        )}
        <button
          type="button"
          data-testid="compartir"
          disabled={fase !== 'fin'}
          onClick={(ev) => {
            ev.currentTarget.blur();
            const c = controlRef.current;
            if (c && c.estado.fase === 'fin') descargarTarjeta(copiarEstado(c.estado));
          }}
        >
          Compartir puntaje
        </button>
      </div>
      <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
    </main>
  );
}
