import { cartuchos, type Cartucho } from './core';
import { codigo, leer, maxPuntaje } from './reto';

const prefijo = 'maquinitas.v1.';
type Oficial = { codigo: string; puntaje: number };

export class Datos {
  readonly records: Record<Cartucho, number> = { callebravo: 0, acropop: 0, canicazo: 0 };
  mute = false;
  almacenamiento: 'local' | 'memoria' = 'local';
  private retados: Oficial[] = [];
  private disco: Storage | null = null;

  constructor(abrir: () => Storage) {
    try {
      this.disco = abrir();
      for (const c of cartuchos) {
        const guardado = this.disco.getItem(prefijo + 'best.' + c);
        if (guardado && /^\d+$/.test(guardado) && Number.isSafeInteger(Number(guardado))) this.records[c] = Number(guardado);
      }
      this.mute = this.disco.getItem(prefijo + 'mute') === '1';
      this.leerRetos(this.disco.getItem(prefijo + 'retos'));
    } catch {
      this.sinDisco();
    }
  }
  private sinDisco() {
    this.disco = null;
    this.almacenamiento = 'memoria';
  }
  private guardar(k: string, v: string) {
    try {
      this.disco?.setItem(prefijo + k, v);
    } catch {
      this.sinDisco();
    }
  }
  private leerRetos(json: string | null) {
    if (json === null) return;
    let contenido: unknown;
    try {
      contenido = JSON.parse(json);
    } catch (e) {
      if (e instanceof SyntaxError) return;
      throw e;
    }
    if (!Array.isArray(contenido)) return;
    for (const r of contenido) {
      if (!r || typeof r !== 'object' || typeof r.codigo !== 'string' || typeof r.puntaje !== 'number' ||
        !Number.isInteger(r.puntaje) || r.puntaje < 0 || r.puntaje > maxPuntaje) continue;
      const d = leer(r.codigo);
      if (d && d.puntaje === null) {
        const id = codigo(d);
        if (this.oficial(id) === null) this.retados.push({ codigo: id, puntaje: r.puntaje });
      }
    }
    this.retados = this.retados.slice(-200);
  }
  sonido() {
    this.mute = !this.mute;
    this.guardar('mute', this.mute ? '1' : '0');
  }
  mejor(c: Cartucho, p: number) {
    if (p <= this.records[c]) return false;
    this.records[c] = p;
    this.guardar('best.' + c, String(p));
    return true;
  }
  oficial(c: string) { return this.retados.find(r => r.codigo === c)?.puntaje ?? null; }
  anotar(codigo: string, puntaje: number) {
    if (this.oficial(codigo) !== null) return;
    this.retados.push({ codigo, puntaje });
    if (this.retados.length > 200) this.retados.shift();
    this.guardar('retos', JSON.stringify(this.retados));
  }
}
