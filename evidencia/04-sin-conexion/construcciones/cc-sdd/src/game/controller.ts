// Único dueño de fase, salto guardado, tiempo real y reinicio (PRD §4.2, §4.7).
import { aEstadoPublico, nuevo, paso as pasoMotor } from '../engine/runner.ts';
import type { Entrada, Estado, EstadoMotor } from '../engine/runner.ts';

export { parseSemilla } from '../engine/random.ts';

export const ESPERA_FIN_MS = 400;

export interface Controlador {
  estado(): Estado;
  paso(ms: number, entrada?: Entrada): void;
  tecla(nombre: string): void;
  accionSaltar(): void;
  alternarPausa(): void;
  pausar(): void;
  agachar(valor: boolean): void;
  nuevaPartida(): void;
  suscribir(f: () => void): () => void;
  arrancar(): void;
  detener(): void;
  readonly manual: boolean;
}

export interface OpcionesControlador {
  semilla: number;
  manual: boolean;
  record: number;
  ahora?: () => number;
  persistir?: (record: number) => void;
}

export function crearControlador(opts: OpcionesControlador): Controlador {
  const ahora = opts.ahora ?? (() => performance.now());
  const persistir = opts.persistir ?? (() => undefined);
  let motor: EstadoMotor = nuevo(opts.semilla, opts.record);
  let saltoPendiente = false;
  let agachando = false;
  let finEn = 0;
  let previo: number | null = null;
  let raf = 0;
  const subs = new Set<() => void>();

  const notificar = (): void => subs.forEach((f) => f());

  // Ruta única de reinicio: equivale a nuevo(semilla, récord vigente) en 'jugando'
  // y restablece todo el estado interno asociado (salto guardado, agachar, marca de choque, reloj).
  function iniciarPartida(): void {
    motor = { ...nuevo(opts.semilla, motor.record), fase: 'jugando' };
    saltoPendiente = false;
    finEn = 0;
    previo = null;
    notificar();
  }

  function aplicar(siguiente: EstadoMotor): void {
    const fin = motor.fase === 'jugando' && siguiente.fase === 'fin';
    motor = siguiente;
    if (fin) {
      finEn = ahora();
      saltoPendiente = false;
      persistir(motor.record);
    }
    notificar();
  }

  function accionSaltar(): void {
    switch (motor.fase) {
      case 'inicio':
      case 'pausa':
        // La pulsación que cambia de fase se consume: no salta ni queda guardada.
        motor = { ...motor, fase: 'jugando' };
        saltoPendiente = false;
        previo = null;
        notificar();
        break;
      case 'jugando':
        saltoPendiente = true;
        break;
      case 'fin':
        if (ahora() - finEn >= ESPERA_FIN_MS) iniciarPartida();
        break;
    }
  }

  function pausar(): void {
    if (motor.fase !== 'jugando') return;
    motor = { ...motor, fase: 'pausa' };
    saltoPendiente = false;
    previo = null;
    notificar();
  }

  function alternarPausa(): void {
    if (motor.fase === 'jugando') pausar();
    else if (motor.fase === 'pausa') {
      motor = { ...motor, fase: 'jugando' };
      saltoPendiente = false;
      previo = null;
      notificar();
    }
  }

  function bucle(t: number): void {
    raf = requestAnimationFrame(bucle);
    if (previo === null) { previo = t; return; }
    const ms = t - previo;
    previo = t;
    if (!(ms > 0) || !Number.isFinite(ms)) return;
    if (motor.fase !== 'jugando') return;
    const salto = saltoPendiente;
    saltoPendiente = false;
    aplicar(pasoMotor(motor, ms, { saltar: salto, agachar: agachando }));
  }

  return {
    manual: opts.manual,
    estado: () => aEstadoPublico(motor),
    paso(ms, entrada) {
      if (!opts.manual || !(ms > 0) || !Number.isFinite(ms)) return;
      if (motor.fase !== 'jugando') return;
      const salto = !!entrada?.saltar || saltoPendiente;
      saltoPendiente = false;
      aplicar(pasoMotor(motor, ms, { saltar: salto, agachar: entrada?.agachar ?? agachando }));
    },
    tecla(nombre) {
      if (!opts.manual) return;
      if (nombre === 'saltar') accionSaltar();
      else if (nombre === 'pausa') alternarPausa();
    },
    accionSaltar,
    alternarPausa,
    pausar,
    agachar(valor) { agachando = valor; },
    nuevaPartida: iniciarPartida,
    suscribir(f) { subs.add(f); return () => { subs.delete(f); }; },
    arrancar() {
      if (opts.manual || raf) return;
      previo = null;
      raf = requestAnimationFrame(bucle);
    },
    detener() { if (raf) cancelAnimationFrame(raf); raf = 0; },
  };
}
