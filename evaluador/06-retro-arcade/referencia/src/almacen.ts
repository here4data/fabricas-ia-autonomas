import type { IdJuego } from "./tipos";

export const CLAVES: Record<IdJuego, string> = {
  circo: "retroArcade.v1.circus",
  pinball: "retroArcade.v1.pinball",
  tiro: "retroArcade.v1.duck",
};

export type Records = Record<IdJuego, number>;

function validar(raw: string | null): number {
  if (raw === null || !/^\d{1,15}$/.test(raw)) return 0;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

/** Récords con localStorage best effort y respaldo en memoria. */
export class Almacen {
  modo: "local" | "memoria" = "local";
  records: Records = { circo: 0, pinball: 0, tiro: 0 };
  private ls: Storage | null = null;

  constructor() {
    try {
      const ls = window.localStorage;
      if (!ls) throw new Error("sin localStorage");
      for (const j of Object.keys(CLAVES) as IdJuego[]) {
        this.records[j] = validar(ls.getItem(CLAVES[j]));
      }
      this.ls = ls;
    } catch {
      this.ls = null;
      this.modo = "memoria";
      this.records = { circo: 0, pinball: 0, tiro: 0 };
    }
  }

  /** Registra un puntaje; solo escribe si supera el récord. Devuelve true si hubo récord nuevo. */
  registrar(j: IdJuego, puntaje: number): boolean {
    const p = Math.floor(puntaje);
    if (!Number.isSafeInteger(p) || p <= this.records[j]) return false;
    this.records[j] = p;
    if (this.modo === "local" && this.ls) {
      try {
        this.ls.setItem(CLAVES[j], String(p));
      } catch {
        this.modo = "memoria";
        this.ls = null;
      }
    }
    return true;
  }
}
