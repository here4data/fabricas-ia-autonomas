import { useLayoutEffect, useRef, useState } from 'react';
import { conectarJuego } from './controller';
import type { Estado, Fase } from './engine/runner';
import { pintarEscena } from './render/scene';
import { descargarTarjeta } from './share/card';

const ROTULOS: Record<Fase, string> = {
  inicio: 'Pulsa espacio o toca para correr',
  jugando: '',
  pausa: 'Pausa',
  fin: 'Sin conexión',
};

function Hoja() {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <path d="M20 31V18M20 25C8 24 6 17 7 11c8 0 13 3 13 12m0-4C20 9 25 6 34 6c0 8-5 14-14 14"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function App() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const juego = useRef<ReturnType<typeof conectarJuego> | null>(null);
  const vigente = useRef<Estado | null>(null);
  const [hud, mostrar] = useState<Pick<Estado, 'fase' | 'puntaje' | 'record'>>({
    fase: 'inicio', puntaje: 0, record: 0,
  });
  const [errorTarjeta, mostrarErrorTarjeta] = useState(false);

  useLayoutEffect(() => {
    const canvas = lienzo.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) throw new Error('No se pudo iniciar el lienzo 2D.');

    function ajustar() {
      if (!canvas || !c) return;
      const { width, height } = canvas.getBoundingClientRect();
      const w = Math.round(width * window.devicePixelRatio);
      const h = Math.round(height * window.devicePixelRatio);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      if (vigente.current) pintarEscena(canvas, c, vigente.current);
    }

    ajustar();
    const instancia = conectarJuego(canvas, estado => {
      const anterior = vigente.current;
      vigente.current = estado;
      pintarEscena(canvas, c, estado);
      const { fase, puntaje, record } = estado;
      if (!anterior || anterior.fase !== fase || anterior.puntaje !== puntaje || anterior.record !== record) {
        mostrar({ fase, puntaje, record });
      }
    });
    juego.current = instancia;
    const tamano = new ResizeObserver(ajustar);
    tamano.observe(canvas);

    let densidad: MediaQueryList;
    function seguirDensidad() {
      densidad?.removeEventListener('change', seguirDensidad);
      densidad = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      densidad.addEventListener('change', seguirDensidad);
      ajustar();
    }
    seguirDensidad();

    return () => {
      tamano.disconnect();
      densidad.removeEventListener('change', seguirDensidad);
      instancia.desconectar();
      juego.current = vigente.current = null;
    };
  }, []);

  async function compartir() {
    const estado = vigente.current;
    if (estado?.fase !== 'fin') return;
    mostrarErrorTarjeta(false);
    try {
      await descargarTarjeta(estado);
    } catch (error) {
      console.error('No se pudo descargar la tarjeta.', error);
      mostrarErrorTarjeta(true);
    }
  }

  return (
    <main className="pagina">
      <header className="cabecera">
        <div className="marca">
          <span className="marca-icono"><Hoja /></span>
          <span>Cuaderno de invernadero</span>
        </div>
        <h1>Sin Conexión</h1>
        <p>Una carrera entre bancales. Afuera, todo puede esperar.</p>
      </header>

      <section className="jardin" aria-label="Juego Sin Conexión">
        <div className="marquesina" aria-hidden="true">
          <span>Invernadero de día</span>
          <span className="marca-luz">Luz de media mañana</span>
        </div>
        <div className="pista">
          <canvas ref={lienzo} data-testid="juego" aria-label="Pista de Brote" aria-describedby="controles" />
          {ROTULOS[hud.fase] && (
            <div className={`rotulo rotulo--${hud.fase}`} role="status">{ROTULOS[hud.fase]}</div>
          )}
        </div>
        <div className="pie-pista">
          <div className="marcador">
            <div className="dato">Puntaje <span>{hud.puntaje}</span></div>
            <div className="dato dato--record" data-testid="record">Récord <span>{hud.record}</span></div>
          </div>
          <p className="controles" id="controles">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
        </div>
      </section>

      <div className="acciones">
        {hud.fase === 'fin' && (
          <button type="button" className="boton-principal" data-testid="nueva-partida" onClick={() => {
            mostrarErrorTarjeta(false);
            juego.current?.reiniciarPartida();
          }}>Nueva partida</button>
        )}
        <button type="button" className="boton-secundario" data-testid="compartir" disabled={hud.fase !== 'fin'}
          onClick={compartir}>Compartir puntaje</button>
      </div>
      {errorTarjeta && hud.fase === 'fin' && <p className="error" role="alert">No se pudo descargar la tarjeta.</p>}
    </main>
  );
}
