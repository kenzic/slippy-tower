import { CALLOUTS, COMBO, SCORE_PER_FLOOR } from '../config';

export interface ComboResult {
  floors: number;
  jumps: number;
  valid: boolean;
  points: number;
  callout: string | null;
  /** Index into CALLOUTS sorted ascending (0 = weakest); -1 when no callout. */
  tier: number;
}

export function calloutFor(floors: number): { text: string; tier: number } | null {
  for (let i = 0; i < CALLOUTS.length; i++) {
    const c = CALLOUTS[i]!;
    if (floors >= c.min) return { text: c.text, tier: CALLOUTS.length - 1 - i };
  }
  return null;
}

export function totalScore(highestFloor: number, comboBonus: number): number {
  return highestFloor * SCORE_PER_FLOOR + comboBonus;
}

/**
 * Tracks multi-floor jump chains.
 * - A landing that gains >= 2 floors starts or extends the combo and refills the timer.
 * - A landing that gains < 2 floors (1-floor hop, same floor, or a drop) ends it.
 * - The timer running out ends it.
 * A finished combo pays floors^2 only if it spans >= 4 floors over >= 2 jumps.
 */
export class Combo {
  floors = 0;
  jumps = 0;
  timer = 0;
  lastFloor = 0;
  bonus = 0;
  best = 0;

  get active(): boolean {
    return this.jumps > 0;
  }

  /** Fraction of combo time remaining (for the HUD meter). */
  get timeFraction(): number {
    return this.active ? this.timer / COMBO.timerFrames : 0;
  }

  reset(startFloor = 0): void {
    this.floors = 0;
    this.jumps = 0;
    this.timer = 0;
    this.lastFloor = startFloor;
    this.bonus = 0;
    this.best = 0;
  }

  /** Call whenever the player lands on a floor. Returns a result if a combo just ended. */
  onLand(floor: number): ComboResult | null {
    const delta = floor - this.lastFloor;
    this.lastFloor = floor;
    if (delta >= COMBO.minFloorsPerJump) {
      this.floors += delta;
      this.jumps += 1;
      this.timer = COMBO.timerFrames;
      return null;
    }
    return this.end();
  }

  /** Advance one simulation step. Returns a result if the timer expired. */
  tick(): ComboResult | null {
    if (!this.active) return null;
    this.timer -= 1;
    if (this.timer <= 0) return this.end();
    return null;
  }

  /** Close the current combo (if any) and bank its points when valid. */
  end(): ComboResult | null {
    if (!this.active) return null;
    const floors = this.floors;
    const jumps = this.jumps;
    const valid = floors >= COMBO.minFloors && jumps >= COMBO.minJumps;
    const points = valid ? floors * floors : 0;
    const c = valid ? calloutFor(floors) : null;
    if (valid) {
      this.bonus += points;
      if (floors > this.best) this.best = floors;
    }
    this.floors = 0;
    this.jumps = 0;
    this.timer = 0;
    return { floors, jumps, valid, points, callout: c?.text ?? null, tier: c?.tier ?? -1 };
  }
}
