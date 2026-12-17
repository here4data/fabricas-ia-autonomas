export const PINBALL_SUBSTEPS = 4;
export const PINBALL_GRAVITY = 0.25; // px/tick^2
export const PINBALL_MAX_SPEED = 17;

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface SegmentDef {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution: number;
  kick?: number;
  tag?: 'wall' | 'slingshot' | 'ramp' | 'gate';
}

export interface BumperDef {
  x: number;
  y: number;
  r: number;
}

export interface FlipperState {
  pivotX: number;
  pivotY: number;
  length: number;
  radius: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  omegaTick: number; // rad/tick
}

export function clampBallSpeed(ball: BallState, maxSpeed = PINBALL_MAX_SPEED): void {
  if (!Number.isFinite(ball.vx) || !Number.isFinite(ball.vy)) {
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  const speedSq = ball.vx * ball.vx + ball.vy * ball.vy;
  if (speedSq > maxSpeed * maxSpeed) {
    const scale = maxSpeed / Math.sqrt(speedSq);
    ball.vx *= scale;
    ball.vy *= scale;
  }
}

export function integrateBallSubstep(ball: BallState, h: number, gravity = PINBALL_GRAVITY): void {
  const vyPrev = ball.vy;
  ball.vy += gravity * h;
  ball.x += ball.vx * h;
  ball.y += 0.5 * (vyPrev + ball.vy) * h;
}

export function resolveBallSegment(ball: BallState, seg: SegmentDef): boolean {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return false;

  let t = ((ball.x - seg.x1) * dx + (ball.y - seg.y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const closestX = seg.x1 + t * dx;
  const closestY = seg.y1 + t * dy;
  const distX = ball.x - closestX;
  const distY = ball.y - closestY;
  const distSq = distX * distX + distY * distY;

  if (distSq >= ball.r * ball.r) return false;

  const dist = Math.sqrt(distSq);
  let nx: number;
  let ny: number;
  if (dist < 1e-6) {
    const len = Math.sqrt(lenSq);
    nx = -dy / len;
    ny = dx / len;
  } else {
    nx = distX / dist;
    ny = distY / dist;
  }

  const overlap = ball.r - dist;
  ball.x += nx * (overlap + 0.01);
  ball.y += ny * (overlap + 0.01);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const e = seg.restitution;
    ball.vx -= (1 + e) * vn * nx;
    ball.vy -= (1 + e) * vn * ny;
    if (seg.kick && seg.kick > 0) {
      const outVn = ball.vx * nx + ball.vy * ny;
      if (outVn < seg.kick) {
        const boost = seg.kick - outVn;
        ball.vx += nx * boost;
        ball.vy += ny * boost;
      }
    }
    clampBallSpeed(ball);
  }
  return true;
}

export function resolveBallBumper(
  ball: BallState,
  bumper: BumperDef,
  minOutSpeed = 7.0,
  restitution = 0.85
): boolean {
  const dx = ball.x - bumper.x;
  const dy = ball.y - bumper.y;
  const minDist = ball.r + bumper.r;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return false;

  const dist = Math.sqrt(distSq);
  const nx = dist < 1e-6 ? 0 : dx / dist;
  const ny = dist < 1e-6 ? -1 : dy / dist;

  const overlap = minDist - dist;
  ball.x += nx * (overlap + 0.02);
  ball.y += ny * (overlap + 0.02);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  if (minOutSpeed > 0) {
    const outVn = ball.vx * nx + ball.vy * ny;
    if (outVn < minOutSpeed) {
      const boost = minOutSpeed - outVn;
      ball.vx += nx * boost;
      ball.vy += ny * boost;
    }
  }
  clampBallSpeed(ball);
  return true;
}

export function stepFlipperSubstep(flipper: FlipperState, pressed: boolean, h: number): void {
  const target = pressed ? flipper.activeAngle : flipper.restAngle;
  const diff = target - flipper.angle;
  const maxRate = pressed ? 0.36 : 0.28; // rad/tick
  const maxStep = maxRate * h;
  if (Math.abs(diff) <= maxStep) {
    flipper.omegaTick = diff / h;
    flipper.angle = target;
  } else {
    const sign = diff > 0 ? 1 : -1;
    flipper.omegaTick = sign * maxRate;
    flipper.angle += sign * maxStep;
  }
}

export function resolveBallFlipper(ball: BallState, flipper: FlipperState): boolean {
  const tipX = flipper.pivotX + Math.cos(flipper.angle) * flipper.length;
  const tipY = flipper.pivotY + Math.sin(flipper.angle) * flipper.length;

  const dx = tipX - flipper.pivotX;
  const dy = tipY - flipper.pivotY;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return false;

  let t = ((ball.x - flipper.pivotX) * dx + (ball.y - flipper.pivotY) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const closestX = flipper.pivotX + t * dx;
  const closestY = flipper.pivotY + t * dy;
  const distX = ball.x - closestX;
  const distY = ball.y - closestY;
  const minDist = ball.r + flipper.radius;
  const distSq = distX * distX + distY * distY;

  if (distSq >= minDist * minDist) return false;

  const dist = Math.sqrt(distSq);
  let nx: number;
  let ny: number;
  if (dist < 1e-6) {
    const len = Math.sqrt(lenSq);
    nx = -dy / len;
    ny = dx / len;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
  } else {
    nx = distX / dist;
    ny = distY / dist;
  }

  const overlap = minDist - dist;
  ball.x += nx * (overlap + 0.05);
  ball.y += ny * (overlap + 0.05);

  // Velocidad tangencial del punto de contacto del flipper
  const rArm = t * flipper.length;
  const vcx = -Math.sin(flipper.angle) * flipper.omegaTick * rArm;
  const vcy = Math.cos(flipper.angle) * flipper.omegaTick * rArm;

  const relVx = ball.vx - vcx;
  const relVy = ball.vy - vcy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const e = 0.48;
    ball.vx -= (1 + e) * relVn * nx;
    ball.vy -= (1 + e) * relVn * ny;
    const contactNormalVel = vcx * nx + vcy * ny;
    if (contactNormalVel > 0.1) {
      const extra = contactNormalVel * 0.55;
      ball.vx += nx * extra;
      ball.vy += ny * extra;
    }
    clampBallSpeed(ball);
  }

  return true;
}
