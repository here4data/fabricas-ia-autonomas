import { carts, type Cartucho } from './core';
import { decode, maxScore } from './reto';

const prefix = 'maquinitas.v1.';
interface Official { codigo: string; puntaje: number; }
const validScore = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

export class Save {
  kind: 'local' | 'memoria' = 'local';
  records = { callebravo: 0, acropop: 0, canicazo: 0 };
  mute = false;
  private official: Official[] = [];
  private pending = new Set<string>();

  constructor() {
    for (const cart of carts) {
      const value = this.read(`best.${cart}`);
      if (value !== null && /^\d+$/.test(value) && validScore(Number(value))) this.records[cart] = Number(value);
    }
    this.mute = this.read('mute') === '1';
    const raw = this.read('retos');
    if (raw !== null) {
      try {
        const entries: unknown = JSON.parse(raw);
        if (Array.isArray(entries)) {
          const known = new Set<string>();
          for (const entry of entries) {
            if (!entry || typeof entry.codigo !== 'string' || !validScore(entry.puntaje) || entry.puntaje > maxScore) continue;
            const code = decode(entry.codigo);
            if (code?.score === null && !known.has(code.code)) {
              this.official.push({ codigo: code.code, puntaje: entry.puntaje });
              known.add(code.code);
            }
          }
          this.official = this.official.slice(-200);
        }
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
    }
  }
  private read(key: string) {
    if (this.kind === 'memoria') return null;
    try { return localStorage.getItem(prefix + key); }
    catch { this.kind = 'memoria'; return null; }
  }
  private write(key: string, value: string) {
    if (this.kind === 'memoria') return;
    try { localStorage.setItem(prefix + key, value); }
    catch { this.kind = 'memoria'; }
  }
  sound() {
    this.mute = !this.mute;
    this.write('mute', this.mute ? '1' : '0');
  }
  best(cart: Cartucho, score: number) {
    if (score <= this.records[cart]) return false;
    this.records[cart] = score;
    this.write(`best.${cart}`, String(score));
    return true;
  }
  result(code: string) { return this.official.find(o => o.codigo === code)?.puntaje; }
  isFirstAttempt(code: string) { return !this.pending.has(code) && this.result(code) === undefined; }
  begin(code: string) {
    if (!this.isFirstAttempt(code)) return false;
    this.pending.add(code);
    return true;
  }
  register(code: string, score: number) {
    this.pending.delete(code);
    if (this.result(code) !== undefined) return false;
    this.official.push({ codigo: code, puntaje: score });
    if (this.official.length > 200) this.official.shift();
    this.write('retos', JSON.stringify(this.official));
    return true;
  }
}
