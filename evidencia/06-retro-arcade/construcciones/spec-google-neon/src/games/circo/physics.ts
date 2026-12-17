export const CIRCO_PIVOTE_Y = 540;
export const CIRCO_HALF_ARM = 56;
export const CIRCO_MIN_PIVOT_X = 72;
export const CIRCO_MAX_PIVOT_X = 728;
export const CIRCO_BOARD_SURFACE_Y = 532;
export const CIRCO_WAIT_Y = 536;
export const CIRCO_FLOOR_Y = 568;
export const CIRCO_ROW_Y: readonly [number, number, number] = [105, 150, 195];
export const CIRCO_ROW_POINTS: readonly [number, number, number] = [10, 5, 2];
export const CIRCO_ROW_DIRS: readonly [1 | -1, 1 | -1, 1 | -1] = [1, -1, 1];
export const CIRCO_ROW_BASE_SPEED: readonly [number, number, number] = [1.3, 1.0, 0.8];

export function impulso(d: number, v: number): { vy: number; angulo: number } {
  const dc = Math.max(0, Math.min(1, Number.isFinite(d) ? d : 0));
  const vc = Math.max(0.5, Number.isFinite(v) ? Math.abs(v) : 0.5);
  const base = 7.4 + 6.0 * (1 - Math.exp(-vc / 12));
  const vy = base * (0.72 + 0.46 * dc);
  const angulo = 5 + 25 * dc;
  return { vy, angulo };
}

export function clampPivotX(x: number): number {
  if (!Number.isFinite(x)) return 400;
  return Math.max(CIRCO_MIN_PIVOT_X, Math.min(CIRCO_MAX_PIVOT_X, x));
}

export function gravityForLevel(nivel: number): number {
  return 0.18 + Math.min(0.06, Math.max(0, nivel - 1) * 0.015);
}

export function rowSpeedForLevel(rowIndex: number, nivel: number): number {
  const base = CIRCO_ROW_BASE_SPEED[rowIndex] ?? 1.0;
  return Math.min(2.6, base * (1 + 0.12 * Math.max(0, nivel - 1)));
}

export function getFreeArmBounds(pivoteX: number, orientacion: 'izq' | 'der'): { minX: number; maxX: number } {
  if (orientacion === 'izq') {
    return { minX: pivoteX - CIRCO_HALF_ARM, maxX: pivoteX - 4 };
  }
  return { minX: pivoteX + 4, maxX: pivoteX + CIRCO_HALF_ARM };
}

export function getWaitingAcrobatX(pivoteX: number, orientacion: 'izq' | 'der'): number {
  return orientacion === 'izq' ? pivoteX + 36 : pivoteX - 36;
}

export function computeNormalizedDistance(x: number, pivoteX: number): number {
  const raw = (Math.abs(x - pivoteX) - 4) / (CIRCO_HALF_ARM - 4);
  return Math.max(0, Math.min(1, raw));
}
