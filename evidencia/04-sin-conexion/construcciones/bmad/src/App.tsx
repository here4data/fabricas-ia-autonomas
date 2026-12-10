import { useCallback, useEffect, useRef, useState } from 'react';
import { Juego, leerRecord, leerSemilla } from './juego';
import { dibujar } from './render/dibujar';
import { descargarTarjeta } from './share/card';
import type { Fase } from './engine/runner';

const UMBRAL_DESLIZ = 20;

interface Vista {
  fase: Fase;
  puntaje: number;
  record: number;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const juegoRef = useRef<Juego | null>(null);
  const syncRef = useRef<() => void>(() => {});
  const [vista, setVista] = useState<Vista>({ fase: 'inicio', puntaje: 0, record: 0 });

  if (juegoRef.current === null) {
    const params = new URLSearchParams(window.location.search);
    juegoRef.current = new Juego(leerSemilla(window.location.search), leerRecord(), params.get('manual') === '1');
  }
  const juego = juegoRef.current;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let ultimo = performance.now();
    let activo = true;

    const sync = () => {
      const e = juego.estado;
      canvas.dataset.fase = e.fase;
      canvas.dataset.puntaje = String(e.puntaje);
      setVista((v) => (v.fase === e.fase && v.puntaje === e.puntaje && v.record === e.record ? v : { fase: e.fase, puntaje: e.puntaje, record: e.record }));
    };
    syncRef.current = sync;

    const ajustar = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round((canvas.clientWidth / 3) * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const bucle = (ahora: number) => {
      if (!activo) return;
      const delta = Math.min(ahora - ultimo, 250);
      ultimo = ahora;
      if (!juego.manual) juego.avanzar(delta);
      ajustar();
      dibujar(ctx, canvas.width, canvas.height, juego.estado, ahora);
      sync();
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);

    window.__juego = {
      estado: () => juego.copiaEstado(),
      paso: (ms, entrada) => {
        if (!juego.manual) return;
        juego.avanzar(ms, entrada);
        sync();
      },
      tecla: (nombre) => {
        if (!juego.manual) return;
        juego.tecla(nombre);
        sync();
      },
    };

    const esSalto = (k: string) => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';
    const esAgachar = (k: string) => k === 'ArrowDown' || k === 's' || k === 'S';
    const esPausa = (k: string) => k === 'p' || k === 'P' || k === 'Escape';

    const alBajar = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const k = ev.key;
      if (esSalto(k)) {
        ev.preventDefault();
        if (!ev.repeat) juego.pulsarSaltar();
      } else if (esAgachar(k)) {
        ev.preventDefault();
        juego.agachar(k.toLowerCase(), true);
      } else if (esPausa(k)) {
        ev.preventDefault();
        if (!ev.repeat) juego.alternarPausa();
      } else return;
      sync();
    };
    const alSubir = (ev: KeyboardEvent) => {
      if (esAgachar(ev.key)) juego.agachar(ev.key.toLowerCase(), false);
      else if (ev.key === ' ') ev.preventDefault();
    };
    const alPerderFoco = () => {
      juego.agachar('s', false);
      juego.agachar('arrowdown', false);
      juego.agachaTactil = false;
      if (!juego.manual) {
        juego.pausar();
        sync();
      }
    };
    const alCambiarVisibilidad = () => {
      if (document.hidden) alPerderFoco();
    };

    let toque: { id: number; x: number; y: number; movido: boolean } | null = null;
    let ultimoPuntero = -1e9;
    const alBajarPuntero = (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse') {
        if (ev.button !== 0) return;
        ultimoPuntero = performance.now();
        juego.pulsarSaltar();
        sync();
        return;
      }
      toque = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, movido: false };
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        /* captura no disponible */
      }
    };
    const alMoverPuntero = (ev: PointerEvent) => {
      if (!toque || toque.id !== ev.pointerId) return;
      const dx = ev.clientX - toque.x;
      const dy = ev.clientY - toque.y;
      if (Math.hypot(dx, dy) > UMBRAL_DESLIZ) toque.movido = true;
      if (dy > UMBRAL_DESLIZ) juego.agachaTactil = true;
    };
    const alSoltarPuntero = (ev: PointerEvent) => {
      if (!toque || toque.id !== ev.pointerId) return;
      const fueToque = !toque.movido && ev.type === 'pointerup';
      toque = null;
      juego.agachaTactil = false;
      if (fueToque) {
        ultimoPuntero = performance.now();
        juego.pulsarSaltar();
        sync();
      }
    };
    const alHacerClic = (ev: MouseEvent) => {
      ev.preventDefault();
      // el clic que sigue a un puntero ya contado (sin importar cuánto duró la pulsación) no cuenta otra vez
      if (ultimoPuntero > 0) {
        const reciente = performance.now() - ultimoPuntero < 10000;
        ultimoPuntero = -1e9;
        if (reciente) return;
      }
      juego.pulsarSaltar();
      sync();
    };

    window.addEventListener('keydown', alBajar);
    window.addEventListener('keyup', alSubir);
    window.addEventListener('blur', alPerderFoco);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    canvas.addEventListener('pointerdown', alBajarPuntero);
    canvas.addEventListener('pointermove', alMoverPuntero);
    canvas.addEventListener('pointerup', alSoltarPuntero);
    canvas.addEventListener('pointercancel', alSoltarPuntero);
    canvas.addEventListener('click', alHacerClic);

    return () => {
      activo = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', alBajar);
      window.removeEventListener('keyup', alSubir);
      window.removeEventListener('blur', alPerderFoco);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      canvas.removeEventListener('pointerdown', alBajarPuntero);
      canvas.removeEventListener('pointermove', alMoverPuntero);
      canvas.removeEventListener('pointerup', alSoltarPuntero);
      canvas.removeEventListener('pointercancel', alSoltarPuntero);
      canvas.removeEventListener('click', alHacerClic);
    };
  }, [juego]);

  const nueva = useCallback(() => {
    juego.nuevaPartida();
    syncRef.current();
    (document.activeElement as HTMLElement | null)?.blur();
  }, [juego]);

  const compartir = useCallback(() => {
    descargarTarjeta(juego.copiaEstado());
    (document.activeElement as HTMLElement | null)?.blur();
  }, [juego]);

  return (
    <main className="app">
      <canvas ref={canvasRef} className="juego" data-testid="juego" data-fase="inicio" data-puntaje="0" />
      <section className="panel">
        <div className="marcador">
          <span>Puntaje {vista.puntaje}</span>
          <span data-testid="record">Récord {vista.record}</span>
        </div>
        <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
        <div className="botones">
          <button type="button" className="boton" data-testid="compartir" disabled={vista.fase !== 'fin'} onClick={compartir}>
            Compartir puntaje
          </button>
          {vista.fase === 'fin' && (
            <button type="button" className="boton" data-testid="nueva-partida" onClick={nueva}>
              Nueva partida
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
