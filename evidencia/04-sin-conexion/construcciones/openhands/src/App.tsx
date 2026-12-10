import { useEffect, useRef, useState } from 'react';
import type { Controlador } from './game/controlador';
import { registrarEntrada } from './game/entrada';
import { dibujar } from './render/dibujo';
import { descargarTarjeta } from './share/card';

export default function App({ c }: { c: Controlador }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState(() => { const e = c.vista(); return { fase: e.fase, puntaje: e.puntaje, record: e.record }; });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const sincronizar = () => {
      const e = c.vista();
      canvas.dataset.fase = e.fase;
      canvas.dataset.puntaje = String(e.puntaje);
      setHud((h) => (h.fase === e.fase && h.puntaje === e.puntaje && h.record === e.record ? h : { fase: e.fase, puntaje: e.puntaje, record: e.record }));
    };
    sincronizar();
    const baja = c.suscribir(sincronizar);
    const quitar = registrarEntrada(c, canvas);
    let raf = 0;
    const bucle = (ahora: number) => {
      if (!c.manual) c.frame(ahora);
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round((canvas.clientWidth / 3) * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      dibujar(ctx, w, h, c.vista());
      sincronizar();
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
    return () => { cancelAnimationFrame(raf); baja(); quitar(); };
  }, [c]);

  const fin = hud.fase === 'fin';
  return (
    <main className="app">
      <div className="escena">
        <canvas ref={canvasRef} className="juego" data-testid="juego" aria-label="Juego Sin Conexión" />
        {hud.fase === 'inicio' && <div className="velo"><p>Pulsa espacio o toca para correr</p></div>}
        {hud.fase === 'pausa' && <div className="velo"><p>Pausa</p></div>}
        {fin && (
          <div className="velo">
            <p className="grande">Sin conexión</p>
            <p>Puntaje {hud.puntaje}</p>
          </div>
        )}
      </div>
      <div className="fila marcador" aria-live="off">
        <span className="dato">Puntaje <b>{hud.puntaje}</b></span>
        <span className="dato" data-testid="record">Récord {hud.record}</span>
      </div>
      <p className="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      <div className="botones">
        <button type="button" data-testid="compartir" disabled={!fin}
          onClick={(ev) => { descargarTarjeta(hud.puntaje, hud.record, c.semilla); ev.currentTarget.blur(); }}>
          Compartir puntaje
        </button>
        {fin && (
          <button type="button" data-testid="nueva-partida" onClick={() => c.nuevaPartida()}>Nueva partida</button>
        )}
      </div>
    </main>
  );
}
