/// <reference types="vite/client" />

import type { Entrada, Estado } from './engine/runner';

export interface InterfazJuegoGlobal {
  estado(): Estado;
  paso(ms: number, entrada?: Entrada): void;
  tecla(nombre: string): void;
}

declare global {
  interface Window {
    __juego: InterfazJuegoGlobal;
  }
}
