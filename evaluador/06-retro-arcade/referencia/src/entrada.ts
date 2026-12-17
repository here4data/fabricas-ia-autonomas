/**
 * Estado de acciones mantenidas. Una pulsación breve (bajar y subir antes del siguiente tick)
 * cuenta como activa durante un tick, para que no se pierda en modo manual.
 */
export class Entrada {
  private abajo = new Map<string, Set<string>>();
  private pulsadas = new Set<string>();

  presionar(accion: string, fuente: string): void {
    let s = this.abajo.get(accion);
    if (!s) {
      s = new Set();
      this.abajo.set(accion, s);
    }
    s.add(fuente);
    this.pulsadas.add(accion);
  }

  soltar(accion: string, fuente: string): void {
    this.abajo.get(accion)?.delete(fuente);
  }

  sostenida(accion: string): boolean {
    return (this.abajo.get(accion)?.size ?? 0) > 0;
  }

  activa(accion: string): boolean {
    return this.sostenida(accion) || this.pulsadas.has(accion);
  }

  finTick(): void {
    this.pulsadas.clear();
  }

  limpiar(): void {
    this.abajo.clear();
    this.pulsadas.clear();
  }
}
