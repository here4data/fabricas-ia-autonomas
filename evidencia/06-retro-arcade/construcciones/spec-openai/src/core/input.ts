import type { Accion, Entrada, Id, Punto } from './types.ts';

const controles: Record<Id, Partial<Record<string, Accion>>> = {
  circo: { ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der', Space: 'girar' },
  pinball: { ArrowLeft: 'izq', KeyZ: 'izq', ArrowRight: 'der', KeyM: 'der', Space: 'cargar', ArrowDown: 'cargar', KeyT: 'tilt' },
  tiro: {},
};
export const accionTecla = (id: Id, code: string) => controles[id][code];

export class Input {
  private readonly fuentes = new Map<string, Accion>();
  private readonly pulsos = new Set<Accion>();
  private readonly soltadas = new Set<Accion>();
  private readonly diferidas = new Set<Accion>();
  puntero: Punto | null = null;

  down(fuente: string, accion: Accion) {
    if (this.fuentes.has(fuente)) return;
    if (!this.activa(accion)) this.pulsos.add(accion);
    this.fuentes.set(fuente, accion);
    this.soltadas.delete(accion);
    this.diferidas.delete(accion);
  }

  up(fuente: string, cancelar = false) {
    const accion = this.fuentes.get(fuente);
    if (!accion) return;
    this.fuentes.delete(fuente);
    if (this.activa(accion)) return;
    if (cancelar) {
      this.pulsos.delete(accion);
      this.soltadas.delete(accion);
      this.diferidas.delete(accion);
    } else if (this.pulsos.has(accion)) {
      this.diferidas.add(accion);
    } else {
      this.soltadas.add(accion);
    }
  }

  private activa(accion: Accion) {
    return [...this.fuentes.values()].includes(accion);
  }

  tick(): Entrada {
    const entrada = {
      held: new Set([...this.fuentes.values(), ...this.pulsos]),
      pressed: new Set(this.pulsos),
      released: new Set(this.soltadas),
      puntero: this.puntero,
    };
    this.pulsos.clear();
    this.soltadas.clear();
    for (const accion of this.diferidas) this.soltadas.add(accion);
    this.diferidas.clear();
    this.puntero = null;
    return entrada;
  }

  clear() {
    this.fuentes.clear();
    this.pulsos.clear();
    this.soltadas.clear();
    this.diferidas.clear();
    this.puntero = null;
  }
}
