import { describe, expect, it } from 'vitest';
import { FLOOR_SPACING, PHYS, VIEW_W } from '../src/config';
import { type Controls, Player, type PlayerEvent } from '../src/game/Player';
import { Tower } from '../src/game/Tower';

const none: Controls = { left: false, right: false, jumpHeld: false, jumpPressed: false };

/** Peak height of a jump launched at horizontal speed vx, on an empty (floor-0-only) test. */
function peakFrom(vx: number): number {
  return (PHYS.jumpBase + PHYS.jumpSpeedFactor * vx) ** 2 / (2 * PHYS.gravity);
}

describe('Player physics', () => {
  it('a standing jump clears the next floor', () => {
    expect(peakFrom(0)).toBeGreaterThan(FLOOR_SPACING + 20);
    expect(peakFrom(0)).toBeLessThan(FLOOR_SPACING * 2);
  });

  it('a top-speed jump clears about five floors', () => {
    const floors = peakFrom(PHYS.maxRunSpeed) / FLOOR_SPACING;
    expect(floors).toBeGreaterThan(4.5);
    expect(floors).toBeLessThan(7);
  });

  it('builds speed on the ground and launches higher when faster', () => {
    const tower = new Tower(1);
    const p = new Player();
    p.reset(60, 0);
    const events: PlayerEvent[] = [];
    for (let i = 0; i < 40; i++) p.update({ ...none, right: true }, tower, events);
    expect(p.vx).toBeGreaterThan(8);
    p.update({ ...none, right: true, jumpPressed: true, jumpHeld: true }, tower, events);
    const jump = events.find((e) => e.type === 'jump');
    expect(jump && jump.type === 'jump' && jump.power).toBeGreaterThan(PHYS.jumpBase + 8);
  });

  it('cannot double jump in mid-air', () => {
    const tower = new Tower(1);
    const p = new Player();
    p.reset(VIEW_W / 2, 0);
    const events: PlayerEvent[] = [];
    p.update({ ...none, jumpPressed: true }, tower, events);
    for (let i = 0; i < 10; i++) p.update(none, tower, events);
    p.update({ ...none, jumpPressed: true }, tower, events);
    expect(events.filter((e) => e.type === 'jump')).toHaveLength(1);
  });

  it('lands back on the ground after a jump and reports it', () => {
    const tower = new Tower(1);
    const p = new Player();
    // Stand where floor 1 cannot be (outside any platform) is not guaranteed, so just check landing somewhere.
    p.reset(VIEW_W / 2, 0);
    const events: PlayerEvent[] = [];
    p.update({ ...none, jumpPressed: true }, tower, events);
    for (let i = 0; i < 120 && !p.grounded; i++) p.update(none, tower, events);
    expect(p.grounded).toBe(true);
    const land = events.find((e) => e.type === 'land');
    expect(land).toBeDefined();
    expect(p.y).toBe(tower.getFloor(p.floorIndex).y);
  });
});
