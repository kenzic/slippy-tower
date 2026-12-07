import { describe, expect, it } from 'vitest';
import { FLOOR_SPACING, PHYS, PLAYER_W, WALL_LEFT, WALL_RIGHT } from '../src/config';
import { findLanding, resolveWalls } from '../src/game/collision';
import { type Floor } from '../src/game/Tower';

const plat = (index: number, x: number, w: number): Floor => ({
  index,
  y: index * FLOOR_SPACING,
  x,
  w,
  fullWidth: false,
});

describe('findLanding', () => {
  const floors = [plat(1, 100, 100), plat(2, 100, 100), plat(3, 300, 100)];

  it('lands when the feet cross a platform top while falling', () => {
    expect(findLanding(150, 85, 78, -7, floors)?.index).toBe(1);
  });

  it('never lands while moving up (one-way platforms)', () => {
    expect(findLanding(150, 75, 85, 10, floors)).toBeNull();
  });

  it('does not tunnel at high fall speed and picks the highest crossed platform', () => {
    // Fell from just above floor 2 to below floor 1 in one step.
    expect(findLanding(150, 165, 70, -95, floors)?.index).toBe(2);
  });

  it('ignores platforms that do not overlap horizontally', () => {
    expect(findLanding(260, 245, 235, -10, floors)).toBeNull();
    expect(findLanding(320, 245, 235, -10, floors)?.index).toBe(3);
  });

  it('lands exactly on the surface when resting', () => {
    expect(findLanding(150, 80, 80, 0, floors)?.index).toBe(1);
  });
});

describe('resolveWalls', () => {
  const half = PLAYER_W / 2;

  it('keeps full speed when bouncing off a wall in the air', () => {
    const r = resolveWalls(WALL_LEFT + 2, -9, half, false);
    expect(r.bounced).toBe(true);
    expect(r.vx).toBeCloseTo(9 * PHYS.airWallBounce);
    expect(r.x).toBe(WALL_LEFT + half);
  });

  it('loses speed bouncing on the ground', () => {
    const r = resolveWalls(WALL_RIGHT - 2, 8, half, true);
    expect(r.bounced).toBe(true);
    expect(r.vx).toBeCloseTo(-8 * PHYS.groundWallBounce);
    expect(r.x).toBe(WALL_RIGHT - half);
  });

  it('leaves the body alone inside the tower', () => {
    expect(resolveWalls(240, 5, half, false)).toEqual({ x: 240, vx: 5, bounced: false });
  });
});
