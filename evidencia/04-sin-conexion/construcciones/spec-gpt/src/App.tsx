import { useLayoutEffect, useRef, useState } from 'react';
import type { Estado } from './engine/runner.ts';
import { crearJuego, elegirSemilla, guardarRecord, leerRecord } from './juego.ts';
import { prepararLienzo } from './render/costa.ts';
import { compartirPuntaje } from './share/card.ts';

const mensajes = {
  inicio: 'Pulsa espacio o toca para correr',
  jugando: '',
  pausa: 'Pausa',
  fin: 'Sin conexión',
};

function marcador({ fase, puntaje, record }: Estado) {
  return { fase, puntaje, record };
}

interface Gesto {
  id: number;
  x: number;
  y: number;
  movido: boolean;
  agachar: boolean;
}

export default function App() {
  const [{ juego, manual }] = useState(() => {
    const parametros = new URLSearchParams(location.search);
    return {
      manual: parametros.get('manual') === '1',
      juego: crearJuego(elegirSemilla(parametros.get('seed')), leerRecord(), () => performance.now(), guardarRecord),
    };
  });
  const [hud, setHud] = useState(() => marcador(juego.actual));
  const lienzo = useRef<HTMLCanvasElement>(null);
  const reiniciar = useRef<() => void>();

  useLayoutEffect(() => {
    const elemento = lienzo.current;
    if (!elemento) throw new Error('No se encontró el lienzo del juego.');
    const canvas = elemento;
    const dibujar = prepararLienzo(canvas);
    const teclasAbajo = new Set<string>();
    let gesto: Gesto | undefined;
    let anterior: number | undefined;
    let animacion = 0;

    function ejecutar(accion: () => void) {
      const previo = juego.actual;
      accion();
      const actual = juego.actual;
      if (previo === actual) return;
      if (previo.fase !== actual.fase) {
        anterior = actual.fase === 'jugando' && !manual ? performance.now() : undefined;
      }
      if (previo.fase !== actual.fase || previo.puntaje !== actual.puntaje || previo.record !== actual.record) {
        setHud(marcador(actual));
      }
      dibujar(actual);
    }

    function frame(ahora: number) {
      if (anterior !== undefined && ahora > anterior) {
        const ms = ahora - anterior;
        anterior = ahora;
        ejecutar(() => juego.avanzar(ms, { agachar: teclasAbajo.size > 0 || gesto?.agachar }));
      }
      animacion = requestAnimationFrame(frame);
    }

    function saltar() {
      ejecutar(() => juego.tecla('saltar'));
    }

    function keydown(evento: KeyboardEvent) {
      const tecla = evento.key.toLowerCase();
      if (tecla === 'arrowdown' || tecla === 's') {
        evento.preventDefault();
        teclasAbajo.add(tecla);
      } else if (tecla === ' ' || tecla === 'arrowup' || tecla === 'w') {
        evento.preventDefault();
        if (!evento.repeat) saltar();
      } else if ((tecla === 'p' || tecla === 'escape') && !evento.repeat) {
        ejecutar(() => juego.tecla('pausa'));
      }
    }

    function keyup(evento: KeyboardEvent) {
      teclasAbajo.delete(evento.key.toLowerCase());
    }

    function perderFoco() {
      teclasAbajo.clear();
      gesto = undefined;
      ejecutar(juego.pausar);
    }

    function visibilidad() {
      if (document.hidden) perderFoco();
    }

    function tocar(evento: PointerEvent) {
      if (evento.pointerType !== 'touch' || gesto) return;
      evento.preventDefault();
      canvas.setPointerCapture(evento.pointerId);
      gesto = { id: evento.pointerId, x: evento.clientX, y: evento.clientY, movido: false, agachar: false };
    }

    function mover(evento: PointerEvent) {
      if (!gesto || gesto.id !== evento.pointerId) return;
      const dy = evento.clientY - gesto.y;
      gesto.movido ||= Math.hypot(evento.clientX - gesto.x, dy) > 20;
      gesto.agachar ||= dy > 20;
    }

    function soltar(evento: PointerEvent) {
      if (!gesto || gesto.id !== evento.pointerId) return;
      mover(evento);
      const tap = !gesto.movido;
      gesto = undefined;
      if (tap) saltar();
    }

    function cancelar(evento: PointerEvent) {
      if (gesto?.id === evento.pointerId) gesto = undefined;
    }

    function click(evento: MouseEvent) {
      // El toque ya se resolvió en pointerup; su clic de compatibilidad no es otra pulsación.
      if (evento instanceof PointerEvent && evento.pointerType === 'touch') return;
      saltar();
    }

    reiniciar.current = () => ejecutar(juego.nuevaPartida);
    window.__juego = {
      estado: juego.estado,
      paso(ms, entrada) { if (manual) ejecutar(() => juego.avanzar(ms, entrada)); },
      tecla(nombre) { if (manual) ejecutar(() => juego.tecla(nombre)); },
    };

    const redibujar = () => dibujar(juego.actual);
    const observador = new ResizeObserver(redibujar);
    observador.observe(canvas);
    window.addEventListener('resize', redibujar);
    redibujar();

    if (!manual) {
      window.addEventListener('keydown', keydown);
      window.addEventListener('keyup', keyup);
      window.addEventListener('blur', perderFoco);
      document.addEventListener('visibilitychange', visibilidad);
      canvas.addEventListener('pointerdown', tocar);
      canvas.addEventListener('pointermove', mover);
      canvas.addEventListener('pointerup', soltar);
      canvas.addEventListener('pointercancel', cancelar);
      canvas.addEventListener('lostpointercapture', cancelar);
      canvas.addEventListener('click', click);
      animacion = requestAnimationFrame(frame);
    }

    return () => {
      observador.disconnect();
      window.removeEventListener('resize', redibujar);
      if (!manual) {
        cancelAnimationFrame(animacion);
        window.removeEventListener('keydown', keydown);
        window.removeEventListener('keyup', keyup);
        window.removeEventListener('blur', perderFoco);
        document.removeEventListener('visibilitychange', visibilidad);
        canvas.removeEventListener('pointerdown', tocar);
        canvas.removeEventListener('pointermove', mover);
        canvas.removeEventListener('pointerup', soltar);
        canvas.removeEventListener('pointercancel', cancelar);
        canvas.removeEventListener('lostpointercapture', cancelar);
        canvas.removeEventListener('click', click);
      }
    };
  }, [juego, manual]);

  return (
    <main className="estacion">
      <header className="cabecera margen">
        <span className="marca"><span className="simbolo" aria-hidden="true" /> Estación costera</span>
        <span className="senal"><span aria-hidden="true" /> Modo sin red</span>
      </header>

      <section className="introduccion margen" aria-labelledby="titulo">
        <div>
          <p className="rotulo">Bitácora de guardia <span aria-hidden="true">/</span> 04</p>
          <h1 id="titulo">Sin <em>Conexión</em></h1>
        </div>
        <p className="lema">Aunque caiga la señal,<br /> la luz sigue.</p>
      </section>

      <section aria-label="Pista del malecón">
        <div className="escena">
          <canvas ref={lienzo} data-testid="juego" data-fase="inicio" data-puntaje="0"
            aria-label="Pista de Sin Conexión" aria-describedby="controles" />
          <span className="visor" aria-hidden="true">04 <span>/</span> MALECÓN</span>
          <div className="overlay" role="status">
            {mensajes[hud.fase] && <p className="mensaje">{mensajes[hud.fase]}</p>}
          </div>
        </div>

        <div className="tablero margen">
          <div className="marcadores">
            <p className="dato"><span>Puntaje</span><strong>{hud.puntaje}</strong></p>
            <p className="dato" data-testid="record"><span>Récord</span><strong>{hud.record}</strong></p>
          </div>
          <div className="acciones">
            {hud.fase === 'fin' && (
              <button type="button" className="principal" data-testid="nueva-partida"
                onClick={() => reiniciar.current?.()}>Nueva partida</button>
            )}
            <button type="button" data-testid="compartir" disabled={hud.fase !== 'fin'}
              onClick={() => {
                const { fase, puntaje, record, semilla } = juego.actual;
                if (fase === 'fin') compartirPuntaje(puntaje, record, semilla);
              }}>Compartir puntaje</button>
          </div>
        </div>
        <p id="controles" className="controles margen">Espacio / ↑ saltar · ↓ agacharse · P pausa</p>
      </section>
    </main>
  );
}
