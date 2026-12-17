export const cartuchos = ['callebravo', 'acropop', 'canicazo'] as const;
export const nombres = { callebravo: 'CALLE BRAVO', acropop: 'ACRO-POP', canicazo: 'CANICAZO' } as const;
export const modos = ['1J', '2J', 'RETO'] as const;
export type Cartucho = typeof cartuchos[number];
export type Modo = typeof modos[number];
export type Jugador = 1 | 2;
export type Boton = 'arriba' | 'abajo' | 'izquierda' | 'derecha' | 'A' | 'B' | 'START';
export type Fuente = number | string;
export type FaseSistema = 'preparados' | 'pausa' | 'fin';
export type Punto = { x: number; y: number };
export type Evento = Punto & { tipo: 'ataque' | 'golpe' | 'dano' | 'baja' | 'cura' | 'salto' | 'rebote' | 'pop' | 'escape' | 'tiro' | 'choque' | 'saca' | 'bono' | 'fase' | 'fin'; fuerte?: boolean };
export type Teclas = { tiene(b: Boton): boolean; pulso(b: Boton): boolean; solto(b: Boton): boolean };
export type Mandos = { teclas(n: Jugador): Teclas; puntero: number | null };
export const dt = 1 / 60;
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
export const otro = (j: Jugador): Jugador => j === 1 ? 2 : 1;
export const azar = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function mulberry32(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export class Reloj {
  private saldo = 0;
  paso(ms: number, paso: () => void) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.saldo += ms * 60;
    const n = Math.floor((this.saldo + 1e-8) / 1000);
    this.saldo -= n * 1000;
    for (let i = 0; i < n; i++) paso();
  }
}

export class Pulsos {
  private fuentes = new Map<string, Set<Fuente>>();
  private bajan = new Set<string>();
  private suben = new Set<string>();
  private vistos = new Set<string>();
  puntero: number | null = null;
  private ultimoPuntero: number | null = null;

  apuntar(x: number) { this.puntero = this.ultimoPuntero = x; }

  entrada(n: Jugador, b: Boton, presionado: boolean, fuente: Fuente = 'api') {
    const k = `${n}${b}`;
    const fuentes = this.fuentes.get(k) ?? new Set<Fuente>();
    if (presionado) {
      if (fuentes.has(fuente)) return;
      if (!fuentes.size) this.bajan.add(k);
      fuentes.add(fuente);
      this.fuentes.set(k, fuentes);
    } else if (fuentes.delete(fuente) && !fuentes.size) {
      this.fuentes.delete(k);
      this.suben.add(k);
    }
  }

  tomar(): Mandos {
    const held = new Set(this.fuentes.keys());
    const bajar = this.bajan;
    const subir = this.suben;
    this.bajan = new Set();
    this.suben = new Set();
    const previos = this.vistos;
    const nuevos = this.vistos = new Set();
    for (const k of bajar) {
      if (!held.has(k)) {
        held.add(k);
        nuevos.add(k);
      }
    }
    const puntero = this.puntero ?? this.ultimoPuntero;
    this.ultimoPuntero = null;
    return {
      puntero,
      teclas: n => ({
        tiene: b => held.has(`${n}${b}`),
        pulso: b => bajar.has(`${n}${b}`),
        solto: b => !held.has(`${n}${b}`) && (previos.has(`${n}${b}`) || subir.has(`${n}${b}`)),
      }),
    };
  }

  limpiar() {
    this.fuentes.clear();
    this.bajan.clear();
    this.suben.clear();
    this.vistos.clear();
    this.puntero = this.ultimoPuntero = null;
  }
}
