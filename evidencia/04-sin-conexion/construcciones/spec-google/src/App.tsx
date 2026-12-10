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
    controller.obtenerSnapshot
  );

  useEffect(() => {
    controller.montarCanvas(canvasRef.current);
    const limpiarEventos = controller.iniciarEventos();
    return () => {
      limpiarEventos();
      controller.montarCanvas(null);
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
    <main className="app-contenedor">
      <header className="app-cabecera">
        <h1 className="app-titulo">Sin Conexión</h1>
        <p className="app-subtitulo">Invernadero de día</p>
      </header>

      <div className="marco-juego">
        <canvas
          ref={canvasRef}
          className="canvas-juego"
          data-testid="juego"
          data-fase={snap.fase}
          data-puntaje={String(snap.puntaje)}
          aria-label="Juego Sin Conexión"
          onClick={controller.manejarClickCanvas}
          onTouchStart={controller.manejarTouchStart}
          onTouchMove={controller.manejarTouchMove}
          onTouchEnd={controller.manejarTouchEnd}
          onTouchCancel={controller.manejarTouchCancel}
        />
      </div>

      <section className="panel-inferior" aria-label="Marcador y controles">
        <div className="fila-hud">
          <div className="marcadores">
            <span className="marcador">
              Puntaje <strong>{snap.puntaje}</strong>
            </span>
            <span className="marcador">
              Récord <strong data-testid="record">{snap.record}</strong>
            </span>
          </div>
          <span
            className={`estado-texto${snap.fase === 'fin' ? ' estado-texto--fin' : ''}`}
          >
            {textoEstado}
          </span>
        </div>

        <p className="controles-leyenda">
          Espacio / ↑ saltar · ↓ agacharse · P pausa
        </p>

        <div className="fila-acciones">
          {snap.fase === 'fin' && (
            <button
              type="button"
              className="boton boton--primario"
              data-testid="nueva-partida"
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
            className="boton boton--secundario"
            data-testid="compartir"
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
            className="boton boton--secundario"
            aria-pressed={snap.silenciado}
            onClick={(e) => {
              e.currentTarget.blur();
              controller.alternarSilencio();
            }}
          >
            {snap.silenciado ? 'Activar sonido' : 'Silenciar'}
          </button>
        </div>
      </section>
    </main>
  );
}

export default App;
