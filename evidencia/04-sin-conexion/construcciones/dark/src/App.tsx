import { useEffect, useRef, useState } from 'react';
import { crearJuego } from './juego';
import type { Juego, Vista } from './juego';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const juegoRef = useRef<Juego | null>(null);
  const [vista, setVista] = useState<Vista>({ fase: 'inicio', puntaje: 0, record: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const juego = crearJuego(canvas, setVista);
    juegoRef.current = juego;
    return () => {
      juego.destruir();
      juegoRef.current = null;
    };
  }, []);

  const fin = vista.fase === 'fin';

  return (
    <main className="app">
      <canvas ref={canvasRef} className="juego" data-testid="juego" data-fase={vista.fase} data-puntaje={vista.puntaje} />
      <section className="panel">
        <div className="marcador">
          <span className="puntaje">Puntaje {vista.puntaje}</span>
          <span className="record" data-testid="record">
            Récord {vista.record}
          </span>
        </div>
        <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
        <div className="botones">
          {fin && (
            <button type="button" data-testid="nueva-partida" onClick={() => { juegoRef.current?.nuevaPartida(); (document.activeElement as HTMLElement | null)?.blur(); }}>
              Nueva partida
            </button>
          )}
          <button type="button" data-testid="compartir" disabled={!fin} onClick={() => { juegoRef.current?.compartir(); (document.activeElement as HTMLElement | null)?.blur(); }}>
            Compartir puntaje
          </button>
        </div>
      </section>
    </main>
  );
}
