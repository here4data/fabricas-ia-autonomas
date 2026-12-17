import type { IdCartucho } from './tipos';

export const ALFABETO_B31 = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BASE = 31;
const MOD_CHK = BASE * BASE; // 961
const MAX_SEMILLA = 4_294_967_295;
const MAX_PUNTAJE = 10_000_000;

const CARTUCHO_A_LETRA: Record<IdCartucho, string> = {
  callebravo: 'B',
  acropop: 'A',
  canicazo: 'C',
};

const LETRA_A_CARTUCHO: Record<string, IdCartucho> = {
  B: 'callebravo',
  A: 'acropop',
  C: 'canicazo',
};

const VALOR_SIMBOLO = new Map<string, number>();
for (let i = 0; i < ALFABETO_B31.length; i++) {
  VALOR_SIMBOLO.set(ALFABETO_B31[i], i);
}

function codificarEntero(valor: number, ancho: number): string {
  let n = Math.floor(valor);
  const chars: string[] = new Array(ancho);
  for (let i = ancho - 1; i >= 0; i--) {
    const digito = n % BASE;
    chars[i] = ALFABETO_B31[digito];
    n = Math.floor(n / BASE);
  }
  return chars.join('');
}

function decodificarEntero(texto: string): number | null {
  let total = 0;
  for (let i = 0; i < texto.length; i++) {
    const v = VALOR_SIMBOLO.get(texto[i]);
    if (v === undefined) return null;
    total = total * BASE + v;
  }
  return total;
}

export function calcularVerificador(cargaUtil: string): string | null {
  let suma = 0;
  for (let i = 0; i < cargaUtil.length; i++) {
    const v = VALOR_SIMBOLO.get(cargaUtil[i]);
    if (v === undefined) return null;
    suma = (suma + (i + 1) * v) % MOD_CHK;
  }
  return codificarEntero(suma, 2);
}

export function codificarReto(cartucho: IdCartucho, semilla: number): string {
  const s = Math.max(0, Math.min(MAX_SEMILLA, Math.floor(semilla)));
  const carga = CARTUCHO_A_LETRA[cartucho] + codificarEntero(s, 7);
  const chk = calcularVerificador(carga)!;
  return `MQ-${carga}-${chk}`;
}

export function codificarResultado(
  cartucho: IdCartucho,
  semilla: number,
  puntaje: number
): string {
  const s = Math.max(0, Math.min(MAX_SEMILLA, Math.floor(semilla)));
  const p = Math.max(0, Math.min(MAX_PUNTAJE, Math.floor(puntaje)));
  const carga =
    CARTUCHO_A_LETRA[cartucho] + codificarEntero(s, 7) + codificarEntero(p, 5);
  const chk = calcularVerificador(carga)!;
  return `MQR-${carga}-${chk}`;
}

export type CodigoDecodificado =
  | {
      tipo: 'reto';
      cartucho: IdCartucho;
      semilla: number;
      codigoReto: string;
    }
  | {
      tipo: 'resultado';
      cartucho: IdCartucho;
      semilla: number;
      puntaje: number;
      codigoReto: string;
      codigoResultado: string;
    };

export function decodificarCodigo(entrada: string): CodigoDecodificado | null {
  if (typeof entrada !== 'string') return null;
  if (!/^[A-Za-z0-9\s-]+$/.test(entrada)) return null;

  const limpio = entrada.toUpperCase().replace(/[\s-]+/g, '');
  if (limpio.startsWith('MQR')) {
    const cuerpo = limpio.slice(3);
    // cartucho(1) + semilla(7) + puntaje(5) + chk(2) = 15
    if (cuerpo.length !== 15) return null;
    const carga = cuerpo.slice(0, 13);
    const chkRecibido = cuerpo.slice(13, 15);
    const chkEsperado = calcularVerificador(carga);
    if (!chkEsperado || chkRecibido !== chkEsperado) return null;

    const cartucho = LETRA_A_CARTUCHO[carga[0]];
    if (!cartucho) return null;

    const semilla = decodificarEntero(carga.slice(1, 8));
    const puntaje = decodificarEntero(carga.slice(8, 13));
    if (
      semilla === null ||
      puntaje === null ||
      semilla < 0 ||
      semilla > MAX_SEMILLA ||
      puntaje < 0 ||
      puntaje > MAX_PUNTAJE
    ) {
      return null;
    }

    return {
      tipo: 'resultado',
      cartucho,
      semilla,
      puntaje,
      codigoReto: codificarReto(cartucho, semilla),
      codigoResultado: codificarResultado(cartucho, semilla, puntaje),
    };
  }

  if (limpio.startsWith('MQ')) {
    const cuerpo = limpio.slice(2);
    // cartucho(1) + semilla(7) + chk(2) = 10
    if (cuerpo.length !== 10) return null;
    const carga = cuerpo.slice(0, 8);
    const chkRecibido = cuerpo.slice(8, 10);
    const chkEsperado = calcularVerificador(carga);
    if (!chkEsperado || chkRecibido !== chkEsperado) return null;

    const cartucho = LETRA_A_CARTUCHO[carga[0]];
    if (!cartucho) return null;

    const semilla = decodificarEntero(carga.slice(1, 8));
    if (semilla === null || semilla < 0 || semilla > MAX_SEMILLA) {
      return null;
    }

    return {
      tipo: 'reto',
      cartucho,
      semilla,
      codigoReto: codificarReto(cartucho, semilla),
    };
  }

  return null;
}
