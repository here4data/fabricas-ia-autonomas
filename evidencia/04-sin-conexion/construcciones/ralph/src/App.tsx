import { useEffect, useRef, useState } from 'react';
import { crearJuego, leerRecord, type Info, type Juego } from './juego';
import { leerSemilla } from './engine/random';
import { descargarTarjeta } from './share/card';

const params = new URLSearchParams(window.location.search);
const SEMILLA = leerSemilla(params.get('seed'));
const MANUAL = params.get('manual') === '1';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const juegoRef = useRef<Juego | null>(null);
  const [info, setInfo] = useState<Info>({ fase: 'inicio', puntaje: 0, record: leerRecord() });

  useEffect(() => {
    const juego = crearJuego(canvasRef.current!, SEMILLA, MANUAL, setInfo);
    juegoRef.current = juego;
    return () => { juego.destruir(); juegoRef.current = null; };
  }, []);

  const compartir = (): void => {
    const e = juegoRef.current?.estado();
    if (e && e.fase === 'fin') descargarTarjeta(e.puntaje, e.record, e.semilla);
  };

  return (
    <main className="app">
      <canvas ref={canvasRef} className="juego" data-testid="juego" data-fase="inicio" data-puntaje="0" />
      <div className="marcador">
        <span className="puntaje">Puntaje {info.puntaje}</span>
        <span className="record" data-testid="record">Récord {info.record}</span>
      </div>
      <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      <div className="botones">
        <button type="button" data-testid="compartir" disabled={info.fase !== 'fin'} onClick={compartir}>
          Compartir puntaje
        </button>
        {info.fase === 'fin' && (
          <button type="button" data-testid="nueva-partida" onClick={() => juegoRef.current?.nuevaPartida()}>
            Nueva partida
          </button>
        )}
      </div>
    </main>
  );
}
