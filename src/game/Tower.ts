import { FLOOR_SPACING, GEN, INTERIOR_W, WALL_LEFT, WALL_RIGHT } from '../config';
import { clamp01, lerp } from '../util/math';
import { hashSeed, mulberry32 } from '../util/rng';

export interface Floor {
  index: number;
  /** World y of the walkable top surface. */
  y: number;
  x: number;
  w: number;
  fullWidth: boolean;
}

export function floorTopY(index: number): number {
  return index * FLOOR_SPACING;
}

export function isFullWidthFloor(index: number): boolean {
  return index % GEN.fullWidthEvery === 0;
}

export function floorWidthRange(index: number): { min: number; max: number } {
  const t = clamp01(index / GEN.narrowByFloor);
  const max = lerp(GEN.maxWidthStart, GEN.maxWidthEnd, t);
  const min = Math.max(GEN.minWidthAbs, max * GEN.minWidthRatio);
  return { min, max: Math.max(min, max) };
}

/** Pure: the layout of floor `index` depends only on (seed, index). */
export function generateFloor(seed: number, index: number): Floor {
  const y = floorTopY(index);
  if (isFullWidthFloor(index)) {
    return { index, y, x: WALL_LEFT, w: INTERIOR_W, fullWidth: true };
  }
  const rand = mulberry32(hashSeed(seed, index));
  const { min, max } = floorWidthRange(index);
  const w = Math.round(lerp(min, max, rand()));
  const x = Math.round(lerp(WALL_LEFT, WALL_RIGHT - w, rand()));
  return { index, y, x, w, fullWidth: false };
}

export class Tower {
  private cache = new Map<number, Floor>();

  constructor(readonly seed: number) {}

  getFloor(index: number): Floor {
    let f = this.cache.get(index);
    if (!f) {
      f = generateFloor(this.seed, index);
      this.cache.set(index, f);
    }
    return f;
  }

  /** Floors whose top surface lies within [yMin, yMax] (world units). */
  floorsInRange(yMin: number, yMax: number): Floor[] {
    const lo = Math.max(0, Math.ceil(yMin / FLOOR_SPACING));
    const hi = Math.floor(yMax / FLOOR_SPACING);
    const out: Floor[] = [];
    for (let i = lo; i <= hi; i++) out.push(this.getFloor(i));
    return out;
  }

  /** Drop floors far below the camera so the cache does not grow forever. */
  prune(belowIndex: number): void {
    for (const k of this.cache.keys()) if (k < belowIndex) this.cache.delete(k);
  }
}
