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
  sombraSuave: 'rgba(36, 53, 43, 0.12)',
  cieloArriba: '#DDEFE6',
  cieloAbajo: '#F4EFE3',
  plantasLejanas: '#BFD8C2',
  polen: '#E9C46A',
  naranja: '#F4A261',
  terracotaClaro: '#E07A5F',
  menta: '#3FA7A0',
  hoja: '#6BAA5C',
  helecho: '#3E7C4A',
  florBlanca: '#F7F3E8',
  florBorde: '#B9A98A',
} as const;

export const FUENTES = {
  titulo: 'Georgia, "Times New Roman", serif',
  interfaz: 'system-ui, -apple-system, "Segoe UI", sans-serif',
} as const;

export const MUNDO = {
  ancho: 1100,
  alto: 1100 / 3,
  sueloOffset: 46,
  jugadorX: 80,
  jugadorAncho: 44,
  jugadorAltoPie: 60,
  jugadorAltoAgachado: 30,
} as const;

export function mundoACanvasY(yMundo: number): number {
  return MUNDO.alto - MUNDO.sueloOffset - yMundo;
}
