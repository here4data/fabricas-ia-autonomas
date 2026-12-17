import type { BumperDef, FlipperState, SegmentDef } from './physics.js';

export const PINBALL_TABLE_LEFT = 210;
export const PINBALL_TABLE_RIGHT = 590;
export const PINBALL_TABLE_TOP = 28;
export const PINBALL_TABLE_BOTTOM = 585;
export const PINBALL_LANE_WALL_X = 550;
export const PINBALL_BALL_RADIUS = 9;
export const PINBALL_PLUNGER_SPAWN = { x: 570, y: 515 } as const;
export const PINBALL_FREE_ZONE = { x: 380, y: 305 } as const;
export const PINBALL_DRAIN_POS = { x: 380, y: 552 } as const;
export const PINBALL_DRAIN_Y = 578;

export const PINBALL_LANES_POS: readonly { x: number; y: number }[] = [
  { x: 330, y: 105 },
  { x: 380, y: 105 },
  { x: 430, y: 105 }
];

export const PINBALL_BUMPERS: readonly BumperDef[] = [
  { x: 330, y: 185, r: 20 },
  { x: 430, y: 185, r: 20 },
  { x: 380, y: 238, r: 20 }
];

export const PINBALL_RAMP_SENSOR = { x: 235, y: 150, halfW: 20 } as const;

export function createInitialFlippers(): { izq: FlipperState; der: FlipperState } {
  return {
    izq: {
      pivotX: 305,
      pivotY: 518,
      length: 62,
      radius: 6,
      restAngle: 0.48,
      activeAngle: -0.48,
      angle: 0.48,
      omegaTick: 0
    },
    der: {
      pivotX: 455,
      pivotY: 518,
      length: 62,
      radius: 6,
      restAngle: Math.PI - 0.48,
      activeAngle: Math.PI + 0.48,
      angle: Math.PI - 0.48,
      omegaTick: 0
    }
  };
}

export const PINBALL_STATIC_SEGMENTS: readonly SegmentDef[] = [
  // Pared exterior izquierda y derecha
  { x1: 210, y1: 115, x2: 210, y2: 520, restitution: 0.65, tag: 'wall' },
  { x1: 590, y1: 115, x2: 590, y2: 560, restitution: 0.65, tag: 'wall' },
  // Base del carril de saque
  { x1: 550, y1: 560, x2: 590, y2: 560, restitution: 0.4, tag: 'wall' },
  // Muro interior del carril de saque
  { x1: 550, y1: 122, x2: 550, y2: 560, restitution: 0.65, tag: 'wall' },

  // Arco superior curvo (conduce la bola desde el carril de saque a la galeria superior)
  { x1: 590, y1: 115, x2: 576, y2: 74, restitution: 0.72, tag: 'wall' },
  { x1: 576, y1: 74, x2: 540, y2: 44, restitution: 0.72, tag: 'wall' },
  { x1: 540, y1: 44, x2: 475, y2: 30, restitution: 0.72, tag: 'wall' },
  { x1: 475, y1: 30, x2: 325, y2: 30, restitution: 0.72, tag: 'wall' },
  { x1: 325, y1: 30, x2: 260, y2: 44, restitution: 0.72, tag: 'wall' },
  { x1: 260, y1: 44, x2: 224, y2: 74, restitution: 0.72, tag: 'wall' },
  { x1: 224, y1: 74, x2: 210, y2: 115, restitution: 0.72, tag: 'wall' },

  // Tabiques de los 3 carriles superiores A, B, C (y=90..122)
  { x1: 305, y1: 90, x2: 305, y2: 122, restitution: 0.6, tag: 'wall' },
  { x1: 355, y1: 90, x2: 355, y2: 122, restitution: 0.6, tag: 'wall' },
  { x1: 405, y1: 90, x2: 405, y2: 122, restitution: 0.6, tag: 'wall' },
  { x1: 455, y1: 90, x2: 455, y2: 122, restitution: 0.6, tag: 'wall' },

  // Rampa espacial izquierda (Warp Chute): guia interna
  { x1: 256, y1: 122, x2: 256, y2: 330, restitution: 0.62, tag: 'ramp' },

  // Guias inferiores hacia los flippers
  { x1: 210, y1: 470, x2: 305, y2: 518, restitution: 0.55, tag: 'wall' },
  { x1: 550, y1: 470, x2: 455, y2: 518, restitution: 0.55, tag: 'wall' },

  // Slingshot izquierdo (hipotenusa activa + catetos)
  { x1: 248, y1: 416, x2: 296, y2: 492, restitution: 0.85, kick: 7.2, tag: 'slingshot' },
  { x1: 248, y1: 416, x2: 248, y2: 482, restitution: 0.6, tag: 'wall' },
  { x1: 248, y1: 482, x2: 296, y2: 492, restitution: 0.6, tag: 'wall' },

  // Slingshot derecho (hipotenusa activa + catetos)
  { x1: 512, y1: 416, x2: 464, y2: 492, restitution: 0.85, kick: 7.2, tag: 'slingshot' },
  { x1: 512, y1: 416, x2: 512, y2: 482, restitution: 0.6, tag: 'wall' },
  { x1: 512, y1: 482, x2: 464, y2: 492, restitution: 0.6, tag: 'wall' }
];

export const PINBALL_GATE_SEGMENT: SegmentDef = {
  x1: 550,
  y1: 56,
  x2: 550,
  y2: 122,
  restitution: 0.65,
  tag: 'gate'
};
