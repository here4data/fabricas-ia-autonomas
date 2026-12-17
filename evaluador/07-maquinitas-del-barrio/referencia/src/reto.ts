import type { Cartucho } from './core';
const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const letras: Record<Cartucho, string> = { callebravo: 'B', acropop: 'A', canicazo: 'C' };
const nombres: Record<string, Cartucho> = { B: 'callebravo', A: 'acropop', C: 'canicazo' };
function enc(n: number, len: number) { let s = ''; for (let i = 0; i < len; i++) {
    s = abc[n % 31] + s;
    n = Math.floor(n / 31);
} return s; }
function dec(s: string) { let n = 0; for (const c of s) {
    const v = abc.indexOf(c);
    if (v < 0)
        return NaN;
    n = n * 31 + v;
} return n; }
function check(s: string) { let n = 0; for (let i = 0; i < s.length; i++)
    n += (i + 1) * abc.indexOf(s[i]); return enc(n % 961, 2); }
export function codigo(c: Cartucho, seed: number, score?: number) { const s = letras[c] + enc(seed, 7) + (score === undefined ? '' : enc(score, 5)); return (score === undefined ? 'MQ-' : 'MQR-') + s + '-' + check(s); }
export function parse(texto: string): {
    cartucho: Cartucho;
    semilla: number;
    puntaje?: number;
} | null { const t = texto.toUpperCase().replace(/[\s-]/g, ''); const result = t.startsWith('MQR'); const prefix = result ? 3 : 2; if (!t.startsWith(result ? 'MQR' : 'MQ') || t.length !== (result ? 18 : 12))
    return null; const data = t.slice(prefix, -2); if (!nombres[data[0]] || [...data].some(c => !abc.includes(c)) || check(data) !== t.slice(-2))
    return null; const semilla = dec(data.slice(1, 8)); const puntaje = result ? dec(data.slice(8)) : undefined; if (semilla > 4294967295 || (puntaje !== undefined && puntaje > 10000000))
    return null; return { cartucho: nombres[data[0]], semilla, puntaje }; }
