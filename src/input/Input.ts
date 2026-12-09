import type { Controls } from '../game/Player';

type Action = 'left' | 'right' | 'jump' | 'pause' | 'confirm' | 'mute' | 'home';

const KEYMAP: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
  KeyP: 'pause',
  Escape: 'pause',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  KeyM: 'mute',
  KeyQ: 'home',
};

/**
 * Unifies keyboard and touch into per-step state. "Pressed" flags are latched
 * between steps so a tap shorter than one frame is never lost.
 */
export class Input {
  /** Physical keys currently down (by KeyboardEvent.code), so aliases like A and ← are tracked independently. */
  private heldKeys = new Set<string>();
  private pressed = new Set<Action>();
  /** Touch sources register held actions per pointer id. */
  private touchHeld = new Map<number, Action>();
  /** Called on every user gesture (used to unlock/resume audio, which browsers gate on gestures). */
  onGesture: (() => void) | null = null;
  /** Any key or tap this step (for "press any key" screens). */
  anyPressed = false;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => this.onKeyDown(e));
    target.addEventListener('keyup', (e) => this.onKeyUp(e));
    target.addEventListener('blur', () => {
      this.heldKeys.clear();
      this.touchHeld.clear();
    });
  }

  private gesture(): void {
    this.onGesture?.();
  }

  private onKeyDown(e: KeyboardEvent): void {
    this.gesture();
    // Let DOM form fields (name entry) receive their keys untouched.
    if ((e.target as Element | null)?.tagName === 'INPUT') return;
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) {
      this.pressed.add(action);
      this.anyPressed = true;
    }
    this.heldKeys.add(e.code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  touchDown(pointerId: number, action: Action): void {
    this.gesture();
    this.touchHeld.set(pointerId, action);
    this.pressed.add(action);
    this.anyPressed = true;
  }

  touchUp(pointerId: number): void {
    this.touchHeld.delete(pointerId);
  }

  /** A one-shot press from a UI button or a tap on the canvas (menus). */
  press(action: Action): void {
    this.gesture();
    this.pressed.add(action);
    this.anyPressed = true;
  }

  isHeld(a: Action): boolean {
    for (const code of this.heldKeys) if (KEYMAP[code] === a) return true;
    for (const v of this.touchHeld.values()) if (v === a) return true;
    return false;
  }

  wasPressed(a: Action): boolean {
    return this.pressed.has(a);
  }

  controls(): Controls {
    return {
      left: this.isHeld('left'),
      right: this.isHeld('right'),
      jumpHeld: this.isHeld('jump'),
      jumpPressed: this.wasPressed('jump'),
    };
  }

  /** Clear edge-triggered state after a simulation step consumed it. */
  endStep(): void {
    this.pressed.clear();
    this.anyPressed = false;
  }
}

export type { Action };
