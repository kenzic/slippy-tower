import { describe, expect, it } from 'vitest';
import { Input } from '../src/input/Input';

function setup() {
  const target = new EventTarget();
  const input = new Input(target as unknown as Window);
  const key = (type: 'keydown' | 'keyup', code: string) =>
    target.dispatchEvent(Object.assign(new Event(type), { code, repeat: false }));
  return { input, key, target };
}

describe('Input', () => {
  it('keeps an action held while any of its keys is still down', () => {
    const { input, key } = setup();
    key('keydown', 'ArrowLeft');
    key('keydown', 'KeyA');
    key('keyup', 'KeyA');
    expect(input.isHeld('left')).toBe(true);
    key('keyup', 'ArrowLeft');
    expect(input.isHeld('left')).toBe(false);
  });

  it('latches a press until the step that consumes it', () => {
    const { input, key } = setup();
    key('keydown', 'Space');
    key('keyup', 'Space');
    expect(input.controls()).toMatchObject({ jumpPressed: true, jumpHeld: false });
    input.endStep();
    expect(input.controls().jumpPressed).toBe(false);
  });

  it('combines keyboard and touch holds for the same action', () => {
    const { input, key } = setup();
    input.touchDown(1, 'right');
    key('keydown', 'KeyD');
    input.touchUp(1);
    expect(input.isHeld('right')).toBe(true);
    key('keyup', 'KeyD');
    expect(input.isHeld('right')).toBe(false);
  });

  it('releases everything on blur', () => {
    const { input, key, target } = setup();
    key('keydown', 'ArrowRight');
    input.touchDown(2, 'jump');
    target.dispatchEvent(new Event('blur'));
    expect(input.isHeld('right')).toBe(false);
    expect(input.isHeld('jump')).toBe(false);
  });
});
