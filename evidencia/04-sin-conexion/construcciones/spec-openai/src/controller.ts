import { nuevo, paso, type Entrada, type Estado, type Fase } from './engine/runner';

interface Juego {
  estado(): Estado;
  paso(ms: number, entrada?: Entrada): void;
  tecla(nombre: string): void;
}

declare global {
  interface Window {
    __juego?: Juego;
  }
}

const CLAVE_RECORD = 'sin-conexion:record';
const UMBRAL_TACTIL = 20;

function leerRecord(): number {
  try {
    const texto = localStorage.getItem(CLAVE_RECORD);
    if (texto !== null && /^\d+$/.test(texto)) {
      const valor = Number(texto);
      if (Number.isFinite(valor)) return valor;
    }
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'SecurityError') throw error;
    console.warn('El almacenamiento local no está disponible.', error);
  }
  return 0;
}

function guardarRecord(record: number): void {
  try {
    localStorage.setItem(CLAVE_RECORD, BigInt(record).toString());
  } catch (error) {
    if (!(error instanceof DOMException)
      || (error.name !== 'SecurityError' && error.name !== 'QuotaExceededError')) throw error;
    console.warn('No se pudo guardar el récord.', error);
  }
}

interface Gesto {
  id: number;
  x: number;
  y: number;
  seMovio: boolean;
  agacha: boolean;
}

export function conectarJuego(canvas: HTMLCanvasElement, presentar: (estado: Estado) => void) {
  const parametros = new URLSearchParams(location.search);
  const manual = parametros.get('manual') === '1';
  const valor = parseInt(parametros.get('seed') ?? '', 10);
  const semilla = Number.isInteger(valor) && valor >= 0 ? valor : Date.now() % 2147483647;
  let estado = nuevo(semilla, leerRecord());
  let saltoPendiente = false;
  const teclasAgachado = new Set<string>();
  let gesto: Gesto | undefined;
  let ultimoFrame = 0;
  let choque = 0;
  let raf = 0;
  const listeners = new AbortController();
  const opciones = { signal: listeners.signal };

  function cancelarEntrada(): void {
    saltoPendiente = false;
    teclasAgachado.clear();
    const id = gesto?.id;
    gesto = undefined;
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  function cambiarFase(fase: Fase, base = estado): void {
    cancelarEntrada();
    if (fase === 'jugando') ultimoFrame = performance.now();
    estado = { ...base, fase };
    presentar(estado);
  }

  function reiniciar(): void {
    cambiarFase('jugando', nuevo(semilla, estado.record));
  }

  function tecla(nombre: string): void {
    if (nombre === 'pausa') {
      if (estado.fase === 'jugando') cambiarFase('pausa');
      else if (estado.fase === 'pausa') cambiarFase('jugando');
    } else if (nombre === 'saltar') {
      switch (estado.fase) {
        case 'inicio':
        case 'pausa':
          cambiarFase('jugando');
          break;
        case 'jugando':
          saltoPendiente = true;
          break;
        case 'fin':
          if (performance.now() - choque >= 400) reiniciar();
          break;
      }
    }
  }

  function avanzar(ms: number, entrada: Entrada): void {
    if (estado.fase !== 'jugando') return;
    const siguiente = paso(estado, ms, {
      saltar: saltoPendiente || entrada.saltar,
      agachar: entrada.agachar,
    });
    saltoPendiente = false;
    if (siguiente === estado) return;
    estado = siguiente;
    if (estado.fase === 'fin') {
      choque = performance.now();
      cancelarEntrada();
      guardarRecord(estado.record);
    }
    presentar(estado);
  }

  function frame(tiempo: number): void {
    if (estado.fase === 'jugando' && tiempo > ultimoFrame) {
      const ms = tiempo - ultimoFrame;
      ultimoFrame = tiempo;
      avanzar(ms, { agachar: teclasAgachado.size > 0 || gesto?.agacha });
    }
    raf = requestAnimationFrame(frame);
  }

  function pausarAlSalir(): void {
    if (estado.fase === 'jugando') cambiarFase('pausa');
  }

  function medirGesto(actual: Gesto, evento: PointerEvent): void {
    const dy = evento.clientY - actual.y;
    actual.seMovio ||= Math.hypot(evento.clientX - actual.x, dy) > UMBRAL_TACTIL;
    actual.agacha ||= dy > UMBRAL_TACTIL;
  }

  const api: Juego = {
    estado() {
      const { fase, semilla, t, distancia, puntaje, record, velocidad, y, vy, agachado, obstaculos } = estado;
      return { fase, semilla, t, distancia, puntaje, record, velocidad, y, vy, agachado,
        obstaculos: obstaculos.map(o => ({ ...o })) };
    },
    paso(ms, entrada = {}) { if (manual) avanzar(ms, entrada); },
    tecla(nombre) { if (manual) tecla(nombre); },
  };
  window.__juego = api;

  if (!manual) {
    window.addEventListener('keydown', evento => {
      const key = evento.key.toLowerCase();
      if (key === ' ' && evento.target instanceof HTMLButtonElement) return;
      if (key === 'arrowdown' || key === 's') {
        evento.preventDefault();
        if (!evento.repeat) teclasAgachado.add(key);
      } else if (key === ' ' || key === 'arrowup' || key === 'w' || key === 'p' || key === 'escape') {
        evento.preventDefault();
        if (!evento.repeat) tecla(key === 'p' || key === 'escape' ? 'pausa' : 'saltar');
      }
    }, opciones);
    window.addEventListener('keyup', evento => teclasAgachado.delete(evento.key.toLowerCase()), opciones);
    window.addEventListener('blur', pausarAlSalir, opciones);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pausarAlSalir();
    }, opciones);
    canvas.addEventListener('click', evento => {
      if (!(evento instanceof PointerEvent) || evento.pointerType !== 'touch') tecla('saltar');
    }, opciones);
    canvas.addEventListener('pointerdown', evento => {
      if (evento.pointerType !== 'touch' || !evento.isPrimary || gesto) return;
      gesto = { id: evento.pointerId, x: evento.clientX, y: evento.clientY, seMovio: false, agacha: false };
      canvas.setPointerCapture(evento.pointerId);
    }, opciones);
    canvas.addEventListener('pointermove', evento => {
      if (gesto?.id === evento.pointerId) medirGesto(gesto, evento);
    }, opciones);
    canvas.addEventListener('pointerup', evento => {
      if (gesto?.id !== evento.pointerId) return;
      medirGesto(gesto, evento);
      const tocar = !gesto.seMovio;
      gesto = undefined;
      if (tocar) tecla('saltar');
    }, opciones);
    function cancelarGesto(evento: PointerEvent): void {
      if (gesto?.id === evento.pointerId) gesto = undefined;
    }
    canvas.addEventListener('pointercancel', cancelarGesto, opciones);
    canvas.addEventListener('lostpointercapture', cancelarGesto, opciones);
    raf = requestAnimationFrame(frame);
  }

  presentar(estado);
  return {
    estado: api.estado,
    reiniciarPartida() { if (estado.fase === 'fin') reiniciar(); },
    desconectar() {
      cancelarEntrada();
      listeners.abort();
      if (!manual) cancelAnimationFrame(raf);
      if (window.__juego === api) delete window.__juego;
    },
  };
}
