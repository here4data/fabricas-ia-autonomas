import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { Controlador } from './game/controlador.ts';
import { descargarTarjeta } from './share/card.ts';

const SALTAR = new Set(['ArrowUp', 'w', 'W', ' ']);
const ABAJO = new Set(['ArrowDown', 's', 'S']);
const PAUSA = new Set(['p', 'P', 'Escape']);
const UMBRAL = 20;

export function App({ ctl }: { ctl: Controlador }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const v = useSyncExternalStore(ctl.suscribir, ctl.obtenerVista);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ctl.adjuntar(canvas);
    const teclasAbajo = new Set<string>();

    const keydown = (e: KeyboardEvent) => {
      if (ctl.manual || e.ctrlKey || e.metaKey || e.altKey) return;
      if (SALTAR.has(e.key)) {
        e.preventDefault();
        if (!e.repeat) ctl.saltar();
      } else if (ABAJO.has(e.key)) {
        e.preventDefault();
        teclasAbajo.add(e.key);
        ctl.agacharTeclado = true;
      } else if (PAUSA.has(e.key)) {
        e.preventDefault();
        if (!e.repeat) ctl.alternarPausa();
      }
    };
    const keyup = (e: KeyboardEvent) => {
      if (e.key === ' ') e.preventDefault();
      if (ABAJO.has(e.key)) {
        teclasAbajo.delete(e.key);
        ctl.agacharTeclado = teclasAbajo.size > 0;
      }
    };
    const perderFoco = () => {
      teclasAbajo.clear();
      if (!ctl.manual) ctl.pausarPorFoco();
    };
    const visibilidad = () => {
      if (document.hidden) perderFoco();
    };

    // Toque: el salto ocurre al soltar sin haberse desplazado más de 20 px; deslizar hacia abajo > 20 px agacha.
    let ini: { x: number; y: number } | null = null;
    let agachando = false;
    let ultimoToque = -10000;
    const tStart = (e: TouchEvent) => {
      e.preventDefault();
      ultimoToque = performance.now();
      if (ctl.manual) return;
      const t = e.changedTouches[0];
      ini = { x: t.clientX, y: t.clientY };
      agachando = false;
    };
    const tMove = (e: TouchEvent) => {
      e.preventDefault();
      if (ctl.manual || !ini || agachando) return;
      const t = e.changedTouches[0];
      if (t.clientY - ini.y > UMBRAL) {
        agachando = true;
        ctl.agacharToque = true;
      }
    };
    const tEnd = (e: TouchEvent) => {
      e.preventDefault();
      ultimoToque = performance.now();
      if (ctl.manual || !ini) return;
      const t = e.changedTouches[0];
      const movido = Math.hypot(t.clientX - ini.x, t.clientY - ini.y) > UMBRAL;
      if (e.type === 'touchend' && !agachando && !movido) ctl.saltar();
      ctl.agacharToque = false;
      agachando = false;
      ini = null;
    };
    const clic = () => {
      if (ctl.manual) return;
      if (performance.now() - ultimoToque < 800) return; // misma pulsación que el toque
      ctl.saltar();
    };

    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', perderFoco);
    document.addEventListener('visibilitychange', visibilidad);
    canvas.addEventListener('touchstart', tStart, { passive: false });
    canvas.addEventListener('touchmove', tMove, { passive: false });
    canvas.addEventListener('touchend', tEnd, { passive: false });
    canvas.addEventListener('touchcancel', tEnd, { passive: false });
    canvas.addEventListener('click', clic);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', perderFoco);
      document.removeEventListener('visibilitychange', visibilidad);
      canvas.removeEventListener('touchstart', tStart);
      canvas.removeEventListener('touchmove', tMove);
      canvas.removeEventListener('touchend', tEnd);
      canvas.removeEventListener('touchcancel', tEnd);
      canvas.removeEventListener('click', clic);
      ctl.soltar();
    };
  }, [ctl]);

  return (
    <main className="app">
      <div className="escena">
        <canvas ref={canvasRef} className="juego" data-testid="juego" data-fase={v.fase} data-puntaje={v.puntaje} />
        <div className="capa" aria-live="polite">
          {v.fase === 'inicio' && <p className="msg">Pulsa espacio o toca para correr</p>}
          {v.fase === 'pausa' && <p className="msg grande">Pausa</p>}
          {v.fase === 'fin' && (
            <>
              <p className="msg grande">Sin conexión</p>
              <p className="msg">{v.puntaje} puntos</p>
            </>
          )}
        </div>
      </div>
      <div className="marcador">
        <span>Puntaje <strong>{v.puntaje}</strong></span>
        <span>Récord <strong data-testid="record">{v.record}</strong></span>
      </div>
      <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      <div className="botones">
        {v.fase === 'fin' && (
          <button type="button" data-testid="nueva-partida" onClick={() => ctl.nuevaPartida()}>
            Nueva partida
          </button>
        )}
        <button
          type="button"
          data-testid="compartir"
          disabled={v.fase !== 'fin'}
          onClick={() => descargarTarjeta(v.puntaje, v.record, v.semilla)}
        >
          Compartir puntaje
        </button>
      </div>
    </main>
  );
}
