import type { Cartucho } from './core';

const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const letters: Record<Cartucho, string> = { callebravo: 'B', acropop: 'A', canicazo: 'C' };
const cartByLetter: Readonly<Record<string, Cartucho | undefined>> = {
  B: 'callebravo', A: 'acropop', C: 'canicazo'
};
export const maxScore = 10_000_000;

function digits(n: number, width: number) {
  let s = '';
  for (let i = 0; i < width; i++) {
    s = alphabet[n % 31] + s;
    n = Math.floor(n / 31);
  }
  return s;
}
const number = (s: string) => [...s].reduce((v, c) => v * 31 + alphabet.indexOf(c), 0);
const check = (s: string) => digits([...s].reduce((v, c, i) => v + (i + 1) * alphabet.indexOf(c), 0) % 961, 2);

export function encode(cart: Cartucho, seed: number, score?: number) {
  const payload = letters[cart] + digits(seed, 7) + (score === undefined ? '' : digits(score, 5));
  return `${score === undefined ? 'MQ' : 'MQR'}-${payload}-${check(payload)}`;
}

export function decode(text: string) {
  const compact = text.replace(/[\s-]/g, '');
  if (!/^[a-zA-Z2-9]+$/.test(compact)) return null;
  const result = compact.length === 18;
  if (compact.length !== 12 && !result) return null;
  const prefix = result ? 'MQR' : 'MQ';
  const raw = compact.toUpperCase();
  if (!raw.startsWith(prefix)) return null;
  const pay = raw.slice(prefix.length, -2);
  if ([...raw.slice(prefix.length)].some(c => !alphabet.includes(c)) || check(pay) !== raw.slice(-2)) return null;
  const cart = cartByLetter[pay[0]];
  const seed = number(pay.slice(1, 8));
  const score = result ? number(pay.slice(8)) : null;
  if (!cart || seed > 0xffffffff || (score !== null && score > maxScore)) return null;
  return { cart, seed, score, code: encode(cart, seed) };
}

export interface Session {
  codigo: string;
  enlace: string | null;
  cartucho: Cartucho;
  semilla: number;
  fase: 'listo' | 'jugando' | 'resultado';
  tickReto: number;
  puntaje: number;
  oficial: boolean;
  codigoResultado: string | null;
  comparacion: 'gane' | 'perdi' | 'empate' | null;
  puntajeRival: number | null;
  aviso: null | 'CODIGO INVALIDO' | 'ESE RESULTADO ES DE OTRO RETO' | 'JUEGA EL RETO PRIMERO' | 'COMPARTE EL CODIGO';
}
