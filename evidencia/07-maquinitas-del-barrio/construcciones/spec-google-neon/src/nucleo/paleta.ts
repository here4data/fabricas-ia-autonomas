export const BARRIO_16: readonly string[] = [
  '#141824', // 0  Noche Asfalto
  '#263248', // 1  Pizarra Azotea
  '#4a586e', // 2  Cemento Vereda
  '#8c9bae', // 3  Gris Tiza Suave
  '#f4efe3', // 4  Blanco Tiza
  '#5c3422', // 5  Barro Oscuro
  '#a85432', // 6  Ladrillo Barrio
  '#e08b4f', // 7  Ocre Calido
  '#d9383a', // 8  Rojo Globo
  '#f27289', // 9  Coral Feria
  '#f2c94c', // 10 Amarillo Sol
  '#2f7d4f', // 11 Verde Toldo
  '#6fcf97', // 12 Menta Feria
  '#2d6cdf', // 13 Azul Mezclilla
  '#56ccf2', // 14 Celeste Tirita
  '#9b51e0', // 15 Violeta Carpa
] as const;

function hexAUint32ABGR(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export const BARRIO_16_ABGR = new Uint32Array(BARRIO_16.map(hexAUint32ABGR));

export const COL = {
  NOCHE: 0,
  PIZARRA: 1,
  CEMENTO: 2,
  GRIS: 3,
  TIZA: 4,
  BARRO: 5,
  LADRILLO: 6,
  OCRE: 7,
  ROJO: 8,
  CORAL: 9,
  AMARILLO: 10,
  VERDE: 11,
  MENTA: 12,
  AZUL: 13,
  CELESTE: 14,
  VIOLETA: 15,
} as const;
