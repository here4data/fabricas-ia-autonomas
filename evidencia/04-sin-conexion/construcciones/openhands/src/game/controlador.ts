import { copiar, nuevo, partidaNueva, paso, type Entrada, type Estado } from '../engine/runner';

const CLAVE_RECORD = 'sin-conexion:record';
export const ESPERA_FIN_MS = 400;

export function leerRecord(): number {
  try {
    const v = localStorage.getItem(CLAVE_RECORD);
    return v !== null && /^\d+$/.test(v) ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

function guardarRecord(r: number): void {
  try { localStorage.setItem(CLAVE_RECORD, String(r)); } catch { /* sin almacenamiento */ }
}

/** Une el motor puro con la interfaz: transiciones de §4.2, salto guardado, agacharse y persistencia. */
export class Controlador {
  private e: Estado;
  private pendiente = false;      // salto guardado para el siguiente `paso`
  private teclas = new Set<string>();
  private toque = false;          // dedo abajo tras deslizar > 20 px
  private finEn = 0;              // performance.now() del choque
  private ultimo: number | null = null;
  private oyentes = new Set<() => void>();

  constructor(readonly semilla: number, record: number, readonly manual: boolean) {
    this.e = nuevo(semilla, record);
  }

  estado(): Estado { return copiar(this.e); }
  /** Lectura sin copiar, solo para dibujar. */
  vista(): Estado { return this.e; }
  suscribir(f: () => void): () => void { this.oyentes.add(f); return () => { this.oyentes.delete(f); }; }
  private avisar(): void { this.oyentes.forEach((f) => f()); }

  // --- entrada sostenida -------------------------------------------------
  agachar(origen: string, abajo: boolean): void {
    if (abajo) this.teclas.add(origen); else this.teclas.delete(origen);
  }
  agacharToque(abajo: boolean): void { this.toque = abajo; }
  soltarTodo(): void { this.teclas.clear(); this.toque = false; }

  // --- transiciones -------------------------------------------------------
  private entrar(fase: Estado['fase']): void {
    this.e = { ...this.e, fase };
    this.pendiente = false;     // la pulsación que transiciona se consume
    this.ultimo = null;
    if (fase === 'pausa') this.soltarTodo();
    this.avisar();
  }

  /** Espacio / ↑ / W / clic / toque. */
  saltar(): void {
    switch (this.e.fase) {
      case 'inicio': this.entrar('jugando'); break;
      case 'pausa': this.entrar('jugando'); break;
      case 'jugando': this.pendiente = true; break;
      case 'fin':
        if (performance.now() - this.finEn >= ESPERA_FIN_MS) this.nuevaPartida();
        break;
    }
  }

  alternarPausa(): void {
    if (this.e.fase === 'jugando') this.entrar('pausa');
    else if (this.e.fase === 'pausa') this.entrar('jugando');
  }

  /** Pérdida de foco u ocultamiento: solo pausa. */
  pausar(): void { if (this.e.fase === 'jugando') this.entrar('pausa'); }

  /** Botón `Nueva partida`: sin espera. */
  nuevaPartida(): void {
    this.e = partidaNueva(this.semilla, this.e.record);
    this.pendiente = false;
    this.ultimo = null;
    this.avisar();
  }

  // --- avance ---------------------------------------------------------------
  avanzar(ms: number, entrada: Entrada): void {
    if (this.e.fase !== 'jugando') return;
    const saltar = !!entrada.saltar || this.pendiente;
    if (ms > 0) this.pendiente = false;
    this.e = paso(this.e, ms, { saltar, agachar: entrada.agachar });
    if (this.e.fase === 'fin') {
      this.finEn = performance.now();
      this.pendiente = false;
      this.ultimo = null;
      guardarRecord(this.e.record);
    }
    this.avisar();
  }

  /** Un frame del bucle real: delta real entre `requestAnimationFrame`. */
  frame(ahora: number): void {
    if (this.e.fase !== 'jugando') { this.ultimo = null; return; }
    if (this.ultimo === null) { this.ultimo = ahora; return; }
    const ms = Math.max(0, ahora - this.ultimo);
    this.ultimo = ahora;
    this.avanzar(ms, { agachar: this.teclas.size > 0 || this.toque });
  }
}
