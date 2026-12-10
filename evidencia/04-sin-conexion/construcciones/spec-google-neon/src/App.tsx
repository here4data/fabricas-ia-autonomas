import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ControladorJuego } from './controller/gameController';
import { descargarTarjetaPuntaje } from './share/card';

interface AppProps {
  controller: ControladorJuego;
}

export function App({ controller }: AppProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snap = useSyncExternalStore(
    controller.suscribir,
    controller.obtenerSnapshot,
    controller.obtenerSnapshot,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    controller.vincularCanvas(canvas);
    canvas.addEventListener('touchstart', controller.manejarTouchStart, { passive: true });
    canvas.addEventListener('touchmove', controller.manejarTouchMove, { passive: false });
    canvas.addEventListener('touchend', controller.manejarTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', controller.manejarTouchCancel);

    return () => {
      canvas.removeEventListener('touchstart', controller.manejarTouchStart);
      canvas.removeEventListener('touchmove', controller.manejarTouchMove);
      canvas.removeEventListener('touchend', controller.manejarTouchEnd);
      canvas.removeEventListener('touchcancel', controller.manejarTouchCancel);
      controller.vincularCanvas(null);
    };
  }, [controller]);

  const textoEstado =
    snap.fase === 'inicio'
      ? 'Pulsa espacio o toca para correr'
      : snap.fase === 'pausa'
        ? 'Pausa'
        : snap.fase === 'fin'
          ? `Sin conexión · Puntaje ${snap.puntaje}`
          : 'En carrera';

  return (
    <main className="app-shell">
      <header className="cabecera">
        <h1 className="titulo-app">Sin Conexión</h1>
        <p className="subtitulo-app">Invernadero de día</p>
      </header>

      <section className="marco-lienzo" aria-label="Área de juego">
        <canvas
          ref={canvasRef}
          data-testid="juego"
          data-fase={snap.fase}
          data-puntaje={snap.puntaje}
          className="lienzo-juego"
          onClick={controller.manejarClickCanvas}
          aria-label="Juego Sin Conexión"
        />
      </section>

      <section className="panel-inferior" aria-label="Marcador y controles">
        <div className="fila-hud">
          <div className="grupo-marcadores">
            <div className="marcador">
              <span className="marcador-etiqueta">Puntaje</span>
              <span className="marcador-valor">{snap.puntaje}</span>
            </div>
            <div className="marcador">
              <span className="marcador-etiqueta">Récord</span>
              <strong className="marcador-valor" data-testid="record">
                {snap.record}
              </strong>
            </div>
          </div>

          <span
            className={
              snap.fase === 'fin' ? 'estado-texto estado-texto-fin' : 'estado-texto'
            }
          >
            {textoEstado}
          </span>
        </div>

        <p className="leyenda-controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>

        <div className="fila-botones">
          {snap.fase === 'fin' && (
            <button
              type="button"
              data-testid="nueva-partida"
              className="btn btn-primario"
              onClick={(e) => {
                e.currentTarget.blur();
                controller.nuevaPartidaInmediata();
              }}
            >
              Nueva partida
            </button>
          )}

          <button
            type="button"
            data-testid="compartir"
            className="btn btn-primario"
            disabled={snap.fase !== 'fin'}
            onClick={(e) => {
              e.currentTarget.blur();
              descargarTarjetaPuntaje({
                puntaje: snap.puntaje,
                record: snap.record,
                semilla: snap.semilla,
              });
            }}
          >
            Compartir puntaje
          </button>

          <button
            type="button"
            className="btn btn-secundario"
            aria-pressed={snap.silenciado}
            onClick={(e) => {
              e.currentTarget.blur();
              controller.alternarSilencio();
            }}
          >
            Silenciar
          </button>
        </div>
      </section>
    </main>
  );
}
