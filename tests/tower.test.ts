import { describe, expect, it } from 'vitest';
import { FLOOR_SPACING, GEN, INTERIOR_W, WALL_LEFT, WALL_RIGHT } from '../src/config';
import { floorWidthRange, generateFloor, Tower } from '../src/game/Tower';

describe('Tower generation', () => {
  it('is deterministic per seed and independent of generation order', () => {
    const a = new Tower(42);
    const b = new Tower(42);
    const forward = [1, 2, 3, 50, 99].map((i) => a.getFloor(i));
    const backward = [99, 50, 3, 2, 1].map((i) => b.getFloor(i)).reverse();
    expect(forward).toEqual(backward);
  });

  it('different seeds give different layouts', () => {
    const a = Array.from({ length: 20 }, (_, i) => generateFloor(1, i + 1).x);
    const b = Array.from({ length: 20 }, (_, i) => generateFloor(2, i + 1).x);
    expect(a).not.toEqual(b);
  });

  it('makes floor 0 and every 100th floor full width', () => {
    for (const i of [0, 100, 200, 1000]) {
      const f = generateFloor(7, i);
      expect(f.fullWidth).toBe(true);
      expect(f.x).toBe(WALL_LEFT);
      expect(f.w).toBe(INTERIOR_W);
    }
    expect(generateFloor(7, 101).fullWidth).toBe(false);
  });

  it('keeps every platform inside the walls with a sane width', () => {
    for (let i = 1; i < 1200; i++) {
      const f = generateFloor(99, i);
      expect(f.y).toBe(i * FLOOR_SPACING);
      expect(f.x).toBeGreaterThanOrEqual(WALL_LEFT);
      expect(f.x + f.w).toBeLessThanOrEqual(WALL_RIGHT);
      expect(f.w).toBeGreaterThanOrEqual(GEN.minWidthAbs);
    }
  });

  it('narrows platforms with height', () => {
    expect(floorWidthRange(800).max).toBeLessThan(floorWidthRange(1).max);
    expect(floorWidthRange(5000)).toEqual(floorWidthRange(800));
  });

  it('returns floors within a y range', () => {
    const t = new Tower(1);
    const got = t.floorsInRange(-50, 250).map((f) => f.index);
    expect(got).toEqual([0, 1, 2, 3]);
  });
});
