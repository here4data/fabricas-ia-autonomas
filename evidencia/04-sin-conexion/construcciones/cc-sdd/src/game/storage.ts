const CLAVE = 'sin-conexion:record';

export function leerRecord(): number {
  try {
    const v = window.localStorage.getItem(CLAVE);
    return v !== null && /^\d+$/.test(v) ? parseInt(v, 10) : 0;
  } catch {
    return 0;
  }
}

export function guardarRecord(valor: number): void {
  try {
    window.localStorage.setItem(CLAVE, String(Math.max(0, Math.floor(valor))));
  } catch {
    /* almacenamiento no disponible: el récord queda en memoria */
  }
}
