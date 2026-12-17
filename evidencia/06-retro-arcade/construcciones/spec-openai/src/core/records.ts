import { ids, type Id } from './types.ts';

const claves = { circo: 'circus', pinball: 'pinball', tiro: 'duck' };
const clave = (id: Id) => `retroArcade.v1.${claves[id]}`;

export class Records {
  readonly valores: Record<Id, number> = { circo: 0, pinball: 0, tiro: 0 };
  modo: 'local' | 'memoria' = 'local';
  private storage: Storage | null = null;

  constructor(getStorage: () => Storage, private readonly avisar: () => void) {
    try {
      this.storage = getStorage();
      for (const id of ids) {
        const valor = this.storage.getItem(clave(id));
        if (valor !== null && /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor))) {
          this.valores[id] = Number(valor);
        }
      }
    } catch {
      this.degradar();
    }
  }

  private degradar() {
    this.modo = 'memoria';
    this.storage = null;
    this.avisar();
  }

  guardar(id: Id, puntos: number) {
    if (puntos <= this.valores[id]) return;
    this.valores[id] = puntos;
    try {
      this.storage?.setItem(clave(id), String(puntos));
    } catch {
      this.degradar();
    }
  }
}
