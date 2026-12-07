import { describe, expect, it } from 'vitest';
import { HighScores, type KV, sanitizeName } from '../src/storage/highScores';

function memStore(init: Record<string, string> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const entry = (score: number, name = 'A') => ({ name, score, floor: score / 10, bestCombo: 0, date: score });

describe('HighScores', () => {
  it('inserts in sorted order and returns the rank', () => {
    const hs = new HighScores(memStore());
    expect(hs.add(entry(100))).toBe(0);
    expect(hs.add(entry(300))).toBe(0);
    expect(hs.add(entry(200))).toBe(1);
    expect(hs.load().map((e) => e.score)).toEqual([300, 200, 100]);
  });

  it('caps the table at 10 and reports scores that miss it', () => {
    const hs = new HighScores(memStore());
    for (let i = 1; i <= 12; i++) hs.add(entry(i * 100));
    const list = hs.load();
    expect(list).toHaveLength(10);
    expect(list[9]!.score).toBe(300);
    expect(hs.qualifies(250, 25)).toBe(false);
    expect(hs.qualifies(350, 35)).toBe(true);
    expect(hs.add(entry(150))).toBe(-1);
  });

  it('a zero score never qualifies', () => {
    expect(new HighScores(memStore()).qualifies(0, 0)).toBe(false);
  });

  it('breaks a tie for 10th place by floor, matching the table order', () => {
    const hs = new HighScores(memStore());
    // Ten entries; 10th place is score 100 on floor 10.
    for (let i = 1; i <= 10; i++) hs.add({ name: 'A', score: i * 100, floor: 10, bestCombo: 0, date: i });
    expect(hs.qualifies(100, 11, 1000)).toBe(true); // same score, higher floor: ranks above
    expect(hs.qualifies(100, 10, 1000)).toBe(false); // full tie: the older entry keeps its place
    expect(hs.qualifies(100, 9, 1000)).toBe(false);
    expect(hs.add({ name: 'B', score: 100, floor: 11, bestCombo: 0, date: 1000 })).toBe(9);
    expect(hs.load()[9]).toMatchObject({ name: 'B', floor: 11 });
  });

  it('reports -1 when the write fails, and the table stays unchanged', () => {
    const data = new Map<string, string>();
    const readOnly: KV = {
      getItem: (k) => data.get(k) ?? null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    };
    const hs = new HighScores(readOnly);
    expect(hs.add(entry(500))).toBe(-1);
    expect(hs.load()).toEqual([]);
  });

  it('recovers from corrupt or malformed storage', () => {
    expect(new HighScores(memStore({ 'slippy-tower:scores': '{not json' })).load()).toEqual([]);
    expect(new HighScores(memStore({ 'slippy-tower:scores': '{"a":1}' })).load()).toEqual([]);
    const mixed = JSON.stringify([entry(500), { name: 5 }, null, entry(700)]);
    expect(new HighScores(memStore({ 'slippy-tower:scores': mixed })).load().map((e) => e.score)).toEqual([700, 500]);
  });

  it('survives a store that throws', () => {
    const throwing: KV = {
      getItem: () => {
        throw new Error('nope');
      },
      setItem: () => {
        throw new Error('nope');
      },
    };
    const hs = new HighScores(throwing);
    expect(hs.load()).toEqual([]);
    expect(hs.add(entry(100))).toBe(-1);
    expect(hs.muted).toBe(false);
  });

  it('persists the last name and mute setting', () => {
    const store = memStore();
    const hs = new HighScores(store);
    hs.lastName = 'PIP';
    hs.muted = true;
    const again = new HighScores(store);
    expect(again.lastName).toBe('PIP');
    expect(again.muted).toBe(true);
  });
});

describe('sanitizeName', () => {
  it('strips odd characters, trims and caps length', () => {
    expect(sanitizeName('  <b>Ice</b>  ')).toBe('bIceb');
    expect(sanitizeName('A'.repeat(30))).toHaveLength(12);
    expect(sanitizeName('   ')).toBe('PENGUIN');
  });
});
