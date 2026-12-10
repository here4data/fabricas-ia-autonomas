import { useEffect, useRef, useState } from 'react';
import type { Controlador } from './game/controller.ts';
import { conectarEntrada } from './game/input.ts';
import { dibujar } from './render/draw.ts';
import { descargarTarjeta } from './share/card.ts';

export default function App({ controlador }: { controlador: Controlador }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [vista, setVista] = useState(() => controlador.estado());

  useEffect(() => controlador.suscribir(() => setVista(controlador.estado())), [controlador]);

  useEffect(() => {
    const cv = lienzo.current;
    if (!cv) return;
    const desconectar = conectarEntrada(controlador, cv);
    controlador.arrancar();
    const ctx = cv.getContext('2d');
    let raf = 0;
    const sincronizar = (): void => {
      const e = controlador.estado();
      cv.dataset.fase = e.fase;
      cv.dataset.puntaje = String(e.puntaje);
    };
    const unsub = controlador.suscribir(sincronizar);
    const frame = (t: number): void => {
      raf = requestAnimationFrame(frame);
      const e = controlador.estado();
      cv.dataset.fase = e.fase;
      cv.dataset.puntaje = String(e.puntaje);
      const dpr = window.devicePixelRatio || 1;
      const ancho = cv.getBoundingClientRect().width;
      if (!ctx || ancho <= 0) return;
      const w = Math.round(ancho * dpr);
      const h = Math.round((ancho / 3) * dpr);
      if (cv.width !== w) cv.width = w;
      if (cv.height !== h) cv.height = h;
      dibujar(ctx, e, ancho, dpr, t);
    };
    sincronizar();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      unsub();
      desconectar();
      controlador.detener();
    };
  }, [controlador]);

  const fin = vista.fase === 'fin';
  return (
    <main className="juego-app">
      <canvas ref={lienzo} data-testid="juego" data-fase={vista.fase} data-puntaje={vista.puntaje} className="lienzo" />
      <div className="marcador">
        <span>Puntaje {vista.puntaje}</span>
        <span data-testid="record">Récord {vista.record}</span>
      </div>
      <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      <div className="botones">
        <button
          type="button"
          data-testid="compartir"
          disabled={!fin}
          onClick={(ev) => {
            descargarTarjeta({ puntaje: vista.puntaje, record: vista.record, semilla: vista.semilla });
            ev.currentTarget.blur();
          }}
        >
          Compartir puntaje
        </button>
        {fin && (
          <button
            type="button"
            data-testid="nueva-partida"
            onClick={(ev) => { controlador.nuevaPartida(); ev.currentTarget.blur(); }}
          >
            Nueva partida
          </button>
        )}
      </div>
    </main>
  );
}
