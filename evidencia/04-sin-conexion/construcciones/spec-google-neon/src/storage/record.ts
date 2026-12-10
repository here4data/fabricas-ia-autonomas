const CLAVE_RECORD = 'sin-conexion:record';

export function leerRecord(): number {
  try {
    const raw = window.localStorage.getItem(CLAVE_RECORD);
    if (raw !== null && /^\d+$/.test(raw)) {
      const n = Number(raw);
      if (Number.isSafeInteger(n) && n >= 0) {
        return n;
      }
    }
  } catch {
    // Entornos sin acceso a localStorage (p. ej. restricciones de file://)
  }
  return 0;
}

export function guardarRecord(record: number): void {
  try {
    const valor = Math.max(0, Math.floor(record));
    window.localStorage.setItem(CLAVE_RECORD, String(valor));
  } catch {
    // Ignorar errores de almacenamiento
  }
}
