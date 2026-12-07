import { describe, expect, it } from 'vitest';
import { COMBO } from '../src/config';
import { calloutFor, Combo, totalScore } from '../src/game/Combo';

describe('Combo', () => {
  it('starts on a landing that gains 2+ floors and extends on the next', () => {
    const c = new Combo();
    expect(c.onLand(2)).toBeNull();
    expect(c.active).toBe(true);
    expect(c.floors).toBe(2);
    expect(c.onLand(5)).toBeNull();
    expect(c.floors).toBe(5);
    expect(c.jumps).toBe(2);
    expect(c.timer).toBe(COMBO.timerFrames);
  });

  it('does not start on a 1-floor hop', () => {
    const c = new Combo();
    expect(c.onLand(1)).toBeNull();
    expect(c.active).toBe(false);
  });

  it('ends on a 1-floor jump and pays floors squared when valid', () => {
    const c = new Combo();
    c.onLand(3);
    c.onLand(6);
    const r = c.onLand(7);
    expect(r).toMatchObject({ floors: 6, jumps: 2, valid: true, points: 36, callout: 'NICE!' });
    expect(c.bonus).toBe(36);
    expect(c.best).toBe(6);
    expect(c.active).toBe(false);
  });

  it('ends when landing on the same floor or falling to a lower one', () => {
    const same = new Combo();
    same.onLand(2);
    same.onLand(4);
    expect(same.onLand(4)?.valid).toBe(true);

    const drop = new Combo();
    drop.onLand(3);
    drop.onLand(6);
    expect(drop.onLand(5)?.points).toBe(36);
  });

  it('ends when the timer runs out', () => {
    const c = new Combo();
    c.onLand(2);
    c.onLand(4);
    let r = null;
    for (let i = 0; i < COMBO.timerFrames && !r; i++) r = c.tick();
    expect(r).toMatchObject({ floors: 4, valid: true, points: 16 });
    expect(c.active).toBe(false);
  });

  it('requires at least 2 jumps', () => {
    const c = new Combo();
    c.onLand(5); // single 5-floor jump
    const r = c.onLand(5);
    expect(r).toMatchObject({ floors: 5, jumps: 1, valid: false, points: 0, callout: null });
    expect(c.bonus).toBe(0);
  });

  it('requires at least 4 floors', () => {
    // 2+2 = 4 is the minimum valid combo; anything smaller cannot have 2 qualifying jumps.
    const c = new Combo();
    c.onLand(2);
    c.onLand(4);
    expect(c.end()?.valid).toBe(true);
  });

  it('end() pays a pending combo (used on game over)', () => {
    const c = new Combo();
    c.onLand(4);
    c.onLand(10);
    expect(c.end()?.points).toBe(100);
    expect(c.end()).toBeNull();
  });

  it('accumulates bonus across combos and tracks the best', () => {
    const c = new Combo();
    c.onLand(2);
    c.onLand(4);
    c.onLand(4); // ends: 4 floors -> 16
    c.onLand(7);
    c.onLand(10);
    c.onLand(13);
    c.end(); // 9 floors -> 81
    expect(c.bonus).toBe(97);
    expect(c.best).toBe(9);
  });
});

describe('scoring', () => {
  it('is 10 per floor plus combo bonus', () => {
    expect(totalScore(0, 0)).toBe(0);
    expect(totalScore(57, 100)).toBe(670);
  });

  it('picks the highest callout tier the combo reaches', () => {
    expect(calloutFor(3)).toBeNull();
    expect(calloutFor(4)?.text).toBe('NICE!');
    expect(calloutFor(4)?.tier).toBe(0);
    expect(calloutFor(15)?.text).toBe('FROSTY!');
    expect(calloutFor(999)?.text).toBe('UNTHAWABLE!');
    expect(calloutFor(999)?.tier).toBe(9);
  });
});
