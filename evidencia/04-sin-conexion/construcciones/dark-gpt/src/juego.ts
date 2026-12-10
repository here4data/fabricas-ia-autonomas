import { nuevo, paso, type Entrada, type Estado } from './engine/runner';

const claveRecord = 'sin-conexion:record';

export function configuracion() {
  const parametros = new URLSearchParams(location.search);
  const semillaURL = Number.parseInt(parametros.get('seed') ?? '', 10);
  const semilla = Number.isInteger(semillaURL) && semillaURL >= 0 ? semillaURL : Date.now() % 2147483647;
  let record = 0;
  try {
    const texto = localStorage.getItem(claveRecord);
    if (texto !== null && /^\d+$/.test(texto) && Number.isInteger(Number(texto))) record = Number(texto);
  } catch (error) {
    console.warn('No se pudo leer el récord local.', error);
  }
  return { inicial: nuevo(semilla, record), manual: parametros.get('manual') === '1' };
}

interface JuegoObservable {
  estado(): Estado;
  paso(ms: number, entrada?: Entrada): void;
  tecla(nombre: string): void;
}

declare global {
  interface Window { __juego: JuegoObservable }
}

export function conectarJuego(
  canvas: HTMLCanvasElement,
  inicial: Estado,
  manual: boolean,
  publicar: (estado: Estado) => void,
) {
  let estado = inicial;
  let saltoPendiente = false;
  let ultimoFrame = 0;
  let choqueEn = 0;
  let frame = 0;
  const teclasAbajo = new Set<string>();
  let gesto: { id: number; x: number; y: number; movido: boolean; agachar: boolean } | null = null;
  const eventos = new AbortController();
  const opciones = { signal: eventos.signal };

  function actualizar(siguiente: Estado) {
    estado = siguiente;
    publicar(estado);
  }

  function jugar(siguiente: Estado) {
    saltoPendiente = false;
    ultimoFrame = performance.now();
    actualizar({ ...siguiente, fase: 'jugando' });
  }

  function reiniciar() {
    jugar(nuevo(estado.semilla, estado.record));
  }

  function pausar() {
    if (estado.fase !== 'jugando') return;
    saltoPendiente = false;
    actualizar({ ...estado, fase: 'pausa' });
  }

  function tecla(nombre: string) {
    if (nombre === 'saltar') {
      switch (estado.fase) {
        case 'inicio':
        case 'pausa':
          jugar(estado);
          break;
        case 'jugando':
          saltoPendiente = true;
          break;
        case 'fin':
          if (performance.now() - choqueEn >= 400) reiniciar();
          break;
      }
    } else if (nombre === 'pausa') {
      if (estado.fase === 'pausa') jugar(estado);
      else pausar();
    }
  }

  function avanzar(ms: number, entrada: Entrada = {}) {
    if (estado.fase !== 'jugando' || !Number.isFinite(ms) || ms <= 0) return;
    const siguiente = paso(estado, ms, {
      saltar: saltoPendiente || entrada.saltar,
      agachar: entrada.agachar,
    });
    saltoPendiente = false;

    if (siguiente.fase === 'fin') {
      choqueEn = performance.now();
      try {
        localStorage.setItem(claveRecord, BigInt(siguiente.record).toString());
      } catch (error) {
        console.warn('No se pudo guardar el récord local.', error);
      }
    }
    actualizar(siguiente);
  }

  function animar(ahora: number) {
    if (estado.fase === 'jugando' && ahora > ultimoFrame) {
      const delta = ahora - ultimoFrame;
      ultimoFrame = ahora;
      avanzar(delta, { agachar: teclasAbajo.size > 0 || gesto?.agachar });
    }
    frame = requestAnimationFrame(animar);
  }

  window.__juego = {
    estado: () => {
      const { fase, semilla, t, distancia, puntaje, record, velocidad, y, vy, agachado, obstaculos } = estado;
      return { fase, semilla, t, distancia, puntaje, record, velocidad, y, vy, agachado,
        obstaculos: obstaculos.map(o => ({ ...o })) };
    },
    paso: (ms, entrada) => { if (manual) avanzar(ms, entrada); },
    tecla: nombre => { if (manual) tecla(nombre); },
  };

  if (!manual) {
    window.addEventListener('keydown', event => {
      const key = event.key.toLowerCase();
      if (key === 'arrowdown' || key === 's') {
        event.preventDefault();
        teclasAbajo.add(key);
      } else if (key === ' ' || key === 'arrowup' || key === 'w') {
        event.preventDefault();
        if (!event.repeat) tecla('saltar');
      } else if (key === 'p' || key === 'escape') {
        event.preventDefault();
        if (!event.repeat) tecla('pausa');
      }
    }, opciones);
    window.addEventListener('keyup', event => teclasAbajo.delete(event.key.toLowerCase()), opciones);

    const perderFoco = () => {
      teclasAbajo.clear();
      gesto = null;
      pausar();
    };
    window.addEventListener('blur', perderFoco, opciones);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) perderFoco();
    }, opciones);

    canvas.addEventListener('click', event => {
      if (!(event instanceof PointerEvent && event.pointerType === 'touch')) tecla('saltar');
    }, opciones);

    const tactil = { ...opciones, passive: false };
    canvas.addEventListener('touchstart', event => {
      event.preventDefault();
      const dedo = event.changedTouches[0];
      if (!gesto && dedo) {
        gesto = { id: dedo.identifier, x: dedo.clientX, y: dedo.clientY, movido: false, agachar: false };
      }
    }, tactil);
    function moverGesto(event: TouchEvent) {
      if (!gesto) return false;
      const id = gesto.id;
      const dedo = Array.from(event.changedTouches).find(toque => toque.identifier === id);
      if (!dedo) return false;
      const dx = dedo.clientX - gesto.x;
      const dy = dedo.clientY - gesto.y;
      gesto.movido ||= Math.hypot(dx, dy) > 20;
      gesto.agachar ||= dy > 20;
      return true;
    }
    canvas.addEventListener('touchmove', event => {
      event.preventDefault();
      moverGesto(event);
    }, tactil);
    canvas.addEventListener('touchend', event => {
      event.preventDefault();
      if (moverGesto(event) && gesto) {
        const toque = !gesto.movido;
        gesto = null;
        if (toque) tecla('saltar');
      }
    }, tactil);
    canvas.addEventListener('touchcancel', event => {
      if (moverGesto(event)) gesto = null;
    }, tactil);
    frame = requestAnimationFrame(animar);
  }

  return {
    reiniciar,
    desconectar() {
      eventos.abort();
      cancelAnimationFrame(frame);
    },
  };
}
