import type { Boton, Cartucho, Jugador, Modo } from './core';
import type { Consola } from './consola';
import { barrio16 } from './pixel';

export function api(c: Consola, pintar: () => void) {
  const accion = (fn: () => void) => { fn(); pintar(); };
  return {
    estado: () => c.estado(),
    paso: (ms: number) => accion(() => c.avanzar(ms)),
    abrir: (cartucho: Cartucho, modo?: Modo) => accion(() => c.abrir(cartucho, modo)),
    menu: () => accion(() => c.menu()),
    paleta: () => [...barrio16],
    entrada: (n: Jugador, b: Boton, p: boolean) => c.mandos.entrada(n, b, p),
    juego: () => {
      const j = c.juego;
      if (!j) return null;
      return {
        estado: () => j.estado(),
        fixture: (nombre: string, ...args: unknown[]) => accion(() => c.fixture(j, nombre, args)),
      };
    },
    reto: () => c.enReto ? {
      estado: () => c.estadoReto(),
      crear: (cartucho: Cartucho) => accion(() => c.crearReto(cartucho)),
      cargar: (texto: string) => accion(() => c.cargarReto(texto)),
      jugar: () => accion(() => c.jugarReto()),
    } : null,
  };
}

declare global {
  interface Window { __maquinitas: ReturnType<typeof api> }
}
