import type { JuegoId, ModoAlmacenamiento, Records } from '../types.js';

export const STORAGE_KEYS: Record<JuegoId, string> = {
  circo: 'retroArcade.v1.circus',
  pinball: 'retroArcade.v1.pinball',
  tiro: 'retroArcade.v1.duck'
};

const PROBE_KEY = '__retroArcade_probe__';
const VALID_INT_RE = /^\d+$/;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function parseValidRecord(raw: string | null): number {
  if (raw === null || !VALID_INT_RE.test(raw)) return 0;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return parsed;
}

export class StorageService {
  private backend: StorageLike | null = null;
  private mode: ModoAlmacenamiento = 'memoria';
  private records: Records = { circo: 0, pinball: 0, tiro: 0 };

  constructor(customBackend?: () => StorageLike | null) {
    this.init(customBackend);
  }

  private init(customBackend?: () => StorageLike | null): void {
    try {
      const ls =
        customBackend !== undefined
          ? customBackend()
          : typeof window !== 'undefined'
            ? window.localStorage
            : null;
      if (!ls) {
        this.mode = 'memoria';
        this.backend = null;
        return;
      }
      ls.setItem(PROBE_KEY, '1');
      const probeRead = ls.getItem(PROBE_KEY);
      ls.removeItem(PROBE_KEY);
      if (probeRead !== '1') {
        this.mode = 'memoria';
        this.backend = null;
        return;
      }
      this.backend = ls;
      this.mode = 'local';
      this.records = {
        circo: parseValidRecord(ls.getItem(STORAGE_KEYS.circo)),
        pinball: parseValidRecord(ls.getItem(STORAGE_KEYS.pinball)),
        tiro: parseValidRecord(ls.getItem(STORAGE_KEYS.tiro))
      };
    } catch {
      this.mode = 'memoria';
      this.backend = null;
      this.records = { circo: 0, pinball: 0, tiro: 0 };
    }
  }

  public getMode(): ModoAlmacenamiento {
    return this.mode;
  }

  public getRecords(): Records {
    return {
      circo: this.records.circo,
      pinball: this.records.pinball,
      tiro: this.records.tiro
    };
  }

  public getRecord(juego: JuegoId): number {
    return this.records[juego];
  }

  public recordScore(juego: JuegoId, puntaje: number): boolean {
    const clean = Number.isFinite(puntaje) ? Math.max(0, Math.floor(puntaje)) : 0;
    if (clean <= this.records[juego]) return false;
    this.records[juego] = clean;
    if (this.mode === 'local' && this.backend) {
      try {
        this.backend.setItem(STORAGE_KEYS[juego], String(clean));
      } catch {
        this.mode = 'memoria';
        this.backend = null;
      }
    }
    return true;
  }
}
