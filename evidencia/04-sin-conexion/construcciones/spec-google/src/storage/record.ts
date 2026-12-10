const CLAVE_RECORD = 'sin-conexion:record';

export function leerRecord(): number {
  try {
    const raw = window.localStorage.getItem(CLAVE_RECORD);
    if (raw !== null && /^\d+$/.test(raw)) {
      const parsed = Number(raw);
      if (Number.isSafeInteger(parsed) && parsed >= 0) {
        return parsed;
      }
    }
  } catch {
    // Entornos sin acceso a localStorage (ej. file:// restringido)
  }
  return 0;
}

export function guardarRecord(record: number): void {
  try {
    const limpio = Math.max(0, Math.floor(record));
    window.localStorage.setItem(CLAVE_RECORD, String(limpio));
  } catch {
    // Ignorar errores de escritura en almacenamiento
  }
}
