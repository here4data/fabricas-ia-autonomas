import type { Circo, impulso } from '../games/circo.ts';
import type { Pinball } from '../games/pinball.ts';
import type { Tiro } from '../games/tiro.ts';
import type { Id, Rect } from './types.ts';

export type APIJuego = (Pick<Circo, 'estado' | 'fixture'> & { impulso: typeof impulso })
  | Pick<Pinball, 'estado' | 'zonaLibre' | 'carrilesPos' | 'drenajePos' | 'colocarBola'>
  | Pick<Tiro, 'estado' | 'disparar'>;

export interface Arcade {
  estado(): {
    pantalla: 'menu' | Id;
    seleccion: 0 | 1 | 2;
    records: Record<Id, number>;
    almacenamiento: 'local' | 'memoria';
    mute: boolean;
    reducirDestellos: boolean;
    reducirMovimiento: boolean;
    simulaciones: 0 | 1;
    tick: number;
  };
  paso(ms: number): void;
  abrir(j: Id): void;
  menu(): void;
  menuItems(): Array<Rect & { juego: Id }>;
  juego(): APIJuego | null;
}

declare global {
  interface Window { __arcade: Arcade }
}
