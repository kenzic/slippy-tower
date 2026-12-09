import { describe, expect, it } from 'vitest';
import type { Sfx } from '../src/audio/Sfx';
import { SCROLL, STEP_HZ } from '../src/config';
import { Game } from '../src/game/Game';
import type { Controls } from '../src/game/Player';
import type { Action, Input } from '../src/input/Input';
import { HighScores, type KV } from '../src/storage/highScores';

class FakeInput {
  held = new Set<Action>();
  pressed = new Set<Action>();
  wasPressed(a: Action): boolean {
    return this.pressed.has(a);
  }
  controls(): Controls {
    return {
      left: this.held.has('left'),
      right: this.held.has('right'),
      jumpHeld: this.held.has('jump'),
      jumpPressed: this.pressed.has('jump'),
    };
  }
  endStep(): void {
    this.pressed.clear();
  }
}

const silentSfx = new Proxy({ muted: true, setMuted() {} } as Record<string, unknown>, {
  get: (t, k) => (k in t ? t[k as string] : () => {}),
}) as unknown as Sfx;

function memStore(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function setup() {
  const input = new FakeInput();
  const names: string[] = [];
  const game = new Game(
    input as unknown as Input,
    silentSfx,
    new HighScores(memStore()),
    { requestName: (_d, submit) => (names.push('asked'), submit('TESTER')) },
    { seed: 1234 },
  );
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      game.step();
      input.endStep();
    }
  };
  const press = (a: Action) => {
    input.pressed.add(a);
    step();
  };
  return { game, input, step, press, names };
}

/** Put the player on top of floor n (as if they had just landed there). */
function placeOn(game: Game, n: number) {
  const f = game.tower.getFloor(n);
  game.player.x = game.player.prevX = f.x + f.w / 2;
  game.player.y = game.player.prevY = f.y;
  game.player.floorIndex = n;
  game.player.grounded = true;
  game.highestFloor = n;
  game.combo.lastFloor = n;
}

describe('Game flow', () => {
  it('starts from the title on jump/confirm', () => {
    const { game, press } = setup();
    expect(game.state).toBe('title');
    press('jump');
    expect(game.state).toBe('playing');
  });

  it('does not scroll before floor 5, so idling on the ground is safe', () => {
    const { game, press, step } = setup();
    press('confirm');
    step(STEP_HZ * 20);
    expect(game.state).toBe('playing');
    expect(game.camera.scrolling).toBe(false);
  });

  it('starts scrolling at floor 5, speeds up every 30 s, and kills an idle player', () => {
    const { game, press, step } = setup();
    press('confirm');
    placeOn(game, SCROLL.startFloor);
    step();
    expect(game.camera.scrolling).toBe(true);
    expect(game.camera.level).toBe(1);

    let frames = 0;
    while (game.state === 'playing' && frames < STEP_HZ * 120) {
      step();
      frames++;
    }
    // Floor 5 sits ~470 px above the view bottom; at 0.6 px/frame it takes ~13 s to scroll off.
    expect(game.state).toBe('dying');
    expect(frames).toBeGreaterThan(STEP_HZ * 8);
    expect(frames).toBeLessThan(STEP_HZ * 30);
  });

  it('raises the scroll level every 30 seconds with a banner', () => {
    const { game, press, step } = setup();
    press('confirm');
    placeOn(game, SCROLL.startFloor);
    step();
    // Keep the player alive by re-placing them near the top of the view each second.
    for (let s = 0; s < 61; s++) {
      step(STEP_HZ);
      const target = Math.floor((game.camera.y + 500) / 80);
      placeOn(game, Math.max(target, game.highestFloor));
    }
    expect(game.camera.level).toBe(3);
    expect(game.state).toBe('playing');
  });

  it('scores 10 per floor, pays combos, and records a qualifying high score', () => {
    const { game, press, step, names } = setup();
    press('confirm');
    placeOn(game, 3);
    game.combo.onLand(3);
    // Simulate a 2-jump, 6-floor combo through the landing path.
    game.combo.lastFloor = 0;
    game.combo.onLand(3);
    game.combo.onLand(6);
    placeOn(game, 6);
    // Fall off the bottom: teleport the player far below the camera.
    game.camera.y = 2000;
    step();
    expect(game.state).toBe('dying');
    expect(game.combo.bonus).toBe(36);
    expect(game.callouts.at(-1)?.text).toBe('NICE!');
    step(120);
    expect(game.state).toBe('gameover');
    expect(names).toEqual(['asked']);
    expect(game.result).toMatchObject({ score: 6 * 10 + 36, floor: 6, bestCombo: 6, awaitingName: false, rank: 0 });
    expect(game.tableCache[0]).toMatchObject({ name: 'TESTER', score: 96 });
    press('jump');
    expect(game.state).toBe('playing');
    expect(game.score).toBe(0);
  });

  it('does not claim or highlight a rank when the score cannot be stored', () => {
    const data = new Map<string, string>();
    // Seed one existing score, then make every later write fail.
    data.set('slippy-tower:scores', JSON.stringify([{ name: 'OLD', score: 5, floor: 0, bestCombo: 0, date: 1 }]));
    const store: KV = {
      getItem: (k) => data.get(k) ?? null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    const input = new FakeInput();
    const game = new Game(
      input as unknown as Input,
      silentSfx,
      new HighScores(store),
      { requestName: (_d, submit) => submit('TESTER') },
      { seed: 1 },
    );
    const step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        game.step();
        input.endStep();
      }
    };
    input.pressed.add('confirm');
    step();
    placeOn(game, 6);
    game.camera.y = 2000;
    step(120);
    expect(game.state).toBe('gameover');
    expect(game.result).toMatchObject({ qualifies: true, awaitingName: false, rank: -1 });
    expect(game.tableCache.map((e) => e.name)).toEqual(['OLD']);
  });

  it('pauses and resumes', () => {
    const { game, press } = setup();
    press('confirm');
    press('pause');
    expect(game.state).toBe('paused');
    press('pause');
    expect(game.state).toBe('playing');
  });

  it('quits to the title screen from the pause screen', () => {
    const { game, press, step } = setup();
    press('confirm');
    step(30);
    press('pause');
    press('home');
    expect(game.state).toBe('title');
    expect(game.runFrames).toBe(0);
  });

  it('ignores the title-screen key while playing', () => {
    const { game, press } = setup();
    press('confirm');
    press('home');
    expect(game.state).toBe('playing');
  });
});

describe('Bot playthrough (real physics)', () => {
  it('a simple run-and-jump bot climbs and earns at least one combo', () => {
    const { game, input, step, press } = setup();
    press('confirm');
    let dir: 'left' | 'right' = 'right';
    let maxFloor = 0;
    for (let i = 0; i < STEP_HZ * 90 && game.state === 'playing'; i++) {
      const p = game.player;
      input.held.clear();
      if (p.grounded) {
        // Turn around near walls; jump once running fast.
        if (p.x > 400) dir = 'left';
        if (p.x < 80) dir = 'right';
        input.held.add(dir);
        if (Math.abs(p.vx) > 8.5) input.pressed.add('jump');
      } else if (p.vy < 0) {
        // Falling: steer toward the highest platform below us.
        const below = game.tower
          .floorsInRange(p.y - 400, p.y)
          .filter((f) => f.y <= p.y)
          .sort((a, b) => b.y - a.y)[0];
        if (below) {
          const cx = below.x + below.w / 2;
          if (Math.abs(cx - p.x) > 10) input.held.add(cx > p.x ? 'right' : 'left');
        }
      } else {
        input.held.add(p.vx >= 0 ? 'right' : 'left');
      }
      step();
      maxFloor = Math.max(maxFloor, game.highestFloor);
    }
    expect(maxFloor).toBeGreaterThan(10);
    expect(game.combo.best).toBeGreaterThanOrEqual(4);
  });
});
