import { useLayoutEffect, useRef, useState } from 'react';
import { configuracion, conectarJuego } from './juego';
import { conectarLienzo } from './render/escena';
import { descargarTarjeta } from './share/card';

export function App() {
  const [config] = useState(configuracion);
  const [estado, publicar] = useState(config.inicial);
  const canvas = useRef<HTMLCanvasElement>(null);
  const juego = useRef<ReturnType<typeof conectarJuego>>();
  const lienzo = useRef<ReturnType<typeof conectarLienzo>>();
  const [errorTarjeta, mostrarErrorTarjeta] = useState(false);

  useLayoutEffect(() => {
    if (!canvas.current) throw new Error('No se encontró el lienzo del juego.');
    const motor = conectarJuego(canvas.current, config.inicial, config.manual, publicar);
    const dibujo = conectarLienzo(canvas.current, config.inicial);
    juego.current = motor;
    lienzo.current = dibujo;
    return () => {
      motor.desconectar();
      dibujo.desconectar();
    };
  }, [config]);

  useLayoutEffect(() => lienzo.current?.dibujar(estado), [estado]);

  const { fase, puntaje, record } = estado;
  function compartir() {
    mostrarErrorTarjeta(false);
    try {
      descargarTarjeta(estado);
    } catch (error) {
      console.error('No se pudo descargar la tarjeta.', error);
      mostrarErrorTarjeta(true);
    }
  }

  return (
    <main className="pagina">
      <header className="cabecera">
        <div className="firma"><span className="baliza" aria-hidden="true" /> ESTACIÓN NÁCAR</div>
        <div className="edicion"><span aria-hidden="true">✦</span> BITÁCORA / 01</div>
      </header>

      <div className="portada">
        <p className="rotulo">EL ÚLTIMO ROMPEOLAS</p>
        <h1>Sin Conexión</h1>
        <p className="bajada">Mantén viva la luz cuando se apague la red.</p>
      </div>

      <section aria-label="Juego Sin Conexión" className="juego">
        <div className="escena">
          <canvas
            ref={canvas}
            data-testid="juego"
            data-fase={fase}
            data-puntaje={puntaje}
            aria-label="Pista del rompeolas"
            aria-describedby="controles"
          />
          {fase !== 'jugando' && (
            <div className="velo">
              <div className="mensaje" aria-live="polite">
                {fase === 'inicio' && <h2>Pulsa espacio o toca para correr</h2>}
                {fase === 'pausa' && <h2>Pausa</h2>}
                {fase === 'fin' && <><h2>Sin conexión</h2><p>Puntaje {puntaje}</p></>}
              </div>
            </div>
          )}
        </div>
        <div className="panel">
          <div className="marcador">
            <div className="dato"><span>Puntaje</span><strong>{puntaje}</strong></div>
            <div className="dato"><span>Récord</span><strong data-testid="record">{record}</strong></div>
          </div>
          <div className="acciones">
            {fase === 'fin' && (
              <button data-testid="nueva-partida" className="primario" type="button" onClick={() => {
                mostrarErrorTarjeta(false);
                juego.current?.reiniciar();
              }}>
                Nueva partida
              </button>
            )}
            <button data-testid="compartir" type="button" disabled={fase !== 'fin'} onClick={compartir}>
              Compartir puntaje
            </button>
          </div>
        </div>
        {fase === 'fin' && errorTarjeta && <p className="error" role="alert">No se pudo descargar la tarjeta.</p>}
        <p className="controles" id="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      </section>
    </main>
  );
}
