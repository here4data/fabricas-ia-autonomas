export const TEMA = {
  fondoPagina: '#F4EFE3',
  superficie: '#FFFDF7',
  textoPrincipal: '#24352B',
  textoSecundario: '#5E6F62',
  acentoPrimario: '#2F7D4F',
  acentoSecundario: '#C8693B',
  peligro: '#B8432F',
  vidrio: '#9CC5B4',
  vidrioBorde: '#5E8F7C',
  cieloSuperior: '#DDEFE6',
  cieloInferior: '#F4EFE3',
  plantasLejanas: '#BFD8C2',
  polen: '#E9C46A',
  naranja: '#F4A261',
  terracotaClaro: '#E07A5F',
  menta: '#3FA7A0',
  hoja: '#6BAA5C',
  helecho: '#3E7C4A',
  florBlanca: '#F7F3E8',
  florBorde: '#B9A98A',
  sombraSuave: 'rgba(36, 53, 43, 0.12)',
} as const;

export const FUENTES = {
  titulo: 'Georgia, "Times New Roman", serif',
  ui: 'system-ui, -apple-system, "Segoe UI", sans-serif',
} as const;

export const WORLD_W = 1100;
export const WORLD_H = 1100 / 3;
export const SUELO_OFFSET = 46;

export function mundoAY(yMundo: number): number {
  return WORLD_H - SUELO_OFFSET - yMundo;
}
