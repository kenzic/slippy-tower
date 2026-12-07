import { PHYS, WALL_LEFT, WALL_RIGHT } from '../config';
import type { Floor } from './Tower';

/** Half-width of the feet used for platform overlap (a little narrower than the body). */
export const FOOT_HALF = 12;

export function feetOverlap(cx: number, floor: Floor, footHalf = FOOT_HALF): boolean {
  return cx + footHalf > floor.x && cx - footHalf < floor.x + floor.w;
}

/**
 * Swept one-way platform test. The feet moved from prevFeetY to newFeetY this step.
 * Only lands while moving down (or resting). Returns the highest platform whose top
 * was crossed and that horizontally overlaps the feet, so fast falls never tunnel.
 */
export function findLanding(
  cx: number,
  prevFeetY: number,
  newFeetY: number,
  vy: number,
  floors: readonly Floor[],
  footHalf = FOOT_HALF,
): Floor | null {
  if (vy > 0) return null;
  let best: Floor | null = null;
  for (const f of floors) {
    if (prevFeetY >= f.y && newFeetY <= f.y && feetOverlap(cx, f, footHalf)) {
      if (!best || f.y > best.y) best = f;
    }
  }
  return best;
}

export interface WallResult {
  x: number;
  vx: number;
  bounced: boolean;
}

/** Keep the body inside the tower; bounce off the side walls (lossless in the air). */
export function resolveWalls(cx: number, vx: number, halfW: number, grounded: boolean): WallResult {
  const k = grounded ? PHYS.groundWallBounce : PHYS.airWallBounce;
  if (cx - halfW < WALL_LEFT) {
    return { x: WALL_LEFT + halfW, vx: vx < 0 ? -vx * k : vx, bounced: vx < 0 };
  }
  if (cx + halfW > WALL_RIGHT) {
    return { x: WALL_RIGHT - halfW, vx: vx > 0 ? -vx * k : vx, bounced: vx > 0 };
  }
  return { x: cx, vx, bounced: false };
}
