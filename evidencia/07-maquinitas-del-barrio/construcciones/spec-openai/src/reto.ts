import { azar, type Cartucho } from './core';

const alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const letras = { callebravo: 'B', acropop: 'A', canicazo: 'C' };
const cartuchoDe = (c: string): Cartucho | null => c === 'B' ? 'callebravo' : c === 'A' ? 'acropop' : c === 'C' ? 'canicazo' : null;
export const maxPuntaje = 10_000_000;
const base = 31;
export type Aviso = 'CODIGO INVALIDO' | 'ESE RESULTADO ES DE OTRO RETO' | 'JUEGA EL RETO PRIMERO' | 'COMPARTE EL CODIGO';
type Comparacion = 'gane' | 'perdi' | 'empate';
export type RetoDatos = { cartucho: Cartucho; semilla: number };

function codificar(n: number, ancho: number) {
  let s = '';
  for (let i = 0; i < ancho; i++) {
    s = alfabeto[n % base] + s;
    n = Math.floor(n / base);
  }
  return s;
}
function numero(s: string) {
  let n = 0;
  for (const c of s) n = n * base + alfabeto.indexOf(c);
  return n;
}
function control(s: string) {
  return codificar([...s].reduce((n, c, i) => n + (i + 1) * alfabeto.indexOf(c), 0) % 961, 2);
}
export function codigo(d: RetoDatos, puntaje?: number) {
  const carga = letras[d.cartucho] + codificar(d.semilla, 7) + (puntaje === undefined ? '' : codificar(puntaje, 5));
  return `${puntaje === undefined ? 'MQ' : 'MQR'}-${carga}-${control(carga)}`;
}
export function leer(texto: string): (RetoDatos & { puntaje: number | null }) | null {
  const s = texto.replace(/[\s-]/g, '');
  if (!/^[a-zA-Z2-9]+$/.test(s)) return null;
  const limpio = s.toUpperCase();
  const esResultado = limpio.length === 18 && limpio.startsWith('MQR');
  if (!esResultado && !(limpio.length === 12 && limpio.startsWith('MQ'))) return null;
  const carga = limpio.slice(esResultado ? 3 : 2, -2);
  const c = cartuchoDe(carga[0]);
  if (!c || ![...limpio.slice(esResultado ? 3 : 2)].every(l => alfabeto.includes(l)) ||
    control(carga) !== limpio.slice(-2)) return null;
  const semilla = numero(carga.slice(1, 8));
  const puntaje = esResultado ? numero(carga.slice(8)) : null;
  if (semilla > 0xffffffff || (puntaje !== null && puntaje > maxPuntaje)) return null;
  return { cartucho: c, semilla, puntaje };
}

export class Reto {
  readonly codigo: string;
  readonly enlace: string | null;
  fase: 'listo' | 'jugando' | 'resultado' = 'listo';
  tickReto = 0;
  puntaje = 0;
  oficial: boolean;
  codigoResultado: string | null = null;
  comparacion: Comparacion | null = null;
  puntajeRival: number | null = null;
  aviso: Aviso | null;

  constructor(readonly datos: RetoDatos, baseUrl: string | null, oficial: boolean) {
    this.codigo = codigo(datos);
    this.enlace = baseUrl === null ? null : `${baseUrl}?reto=${this.codigo}`;
    this.aviso = this.enlace === null ? 'COMPARTE EL CODIGO' : null;
    this.oficial = oficial;
  }
  static nuevo(cartucho: Cartucho) { return { cartucho, semilla: azar() }; }
  jugar(oficial: boolean) {
    this.fase = 'jugando';
    this.tickReto = 0;
    this.puntaje = 0;
    this.oficial = oficial;
    this.codigoResultado = null;
    this.comparacion = null;
    this.puntajeRival = null;
    this.aviso = this.enlace ? null : 'COMPARTE EL CODIGO';
  }
  cerrar(p: number) {
    this.fase = 'resultado';
    this.puntaje = Math.min(maxPuntaje, p);
    this.codigoResultado = codigo(this.datos, this.puntaje);
  }
  comparar(propio: number, rival: number) {
    this.aviso = null;
    this.puntajeRival = rival;
    this.comparacion = propio > rival ? 'gane' : propio < rival ? 'perdi' : 'empate';
  }
  fallar(aviso: Aviso) {
    this.comparacion = null;
    this.puntajeRival = null;
    this.aviso = aviso;
  }
  estado() {
    return {
      codigo: this.codigo, enlace: this.enlace, ...this.datos, fase: this.fase, tickReto: this.tickReto,
      puntaje: this.puntaje, oficial: this.oficial, codigoResultado: this.codigoResultado, comparacion: this.comparacion,
      puntajeRival: this.puntajeRival, aviso: this.aviso,
    };
  }
}
