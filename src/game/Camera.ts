import { GROUND_SCREEN_OFFSET, PLAYER_H, SCROLL, VIEW_H } from '../config';

/**
 * Vertical-only camera. `y` is the world y at the bottom edge of the view.
 * It never moves down: it auto-scrolls (faster every 30 s once started) and
 * catches up when the player climbs into the top part of the screen.
 */
export class Camera {
  y = -GROUND_SCREEN_OFFSET;
  prevY = this.y;
  scrolling = false;
  level = 0;
  levelTimer = 0;

  reset(): void {
    this.y = this.prevY = -GROUND_SCREEN_OFFSET;
    this.scrolling = false;
    this.level = 0;
    this.levelTimer = 0;
  }

  get speed(): number {
    return this.scrolling ? SCROLL.baseSpeed + SCROLL.speedPerLevel * (this.level - 1) : 0;
  }

  /** Fraction of the way to the next speed-up (for the HUD clock). */
  get clockFraction(): number {
    if (!this.scrolling || this.level >= SCROLL.maxLevel) return 0;
    return this.levelTimer / SCROLL.levelUpFrames;
  }

  get top(): number {
    return this.y + VIEW_H;
  }

  /** Returns true on the step the scroll speed increased. */
  update(playerFeetY: number, highestFloor: number): { started: boolean; speedUp: boolean } {
    this.prevY = this.y;
    let started = false;
    let speedUp = false;
    if (!this.scrolling && highestFloor >= SCROLL.startFloor) {
      this.scrolling = true;
      this.level = 1;
      this.levelTimer = 0;
      started = true;
    }
    if (this.scrolling) {
      if (this.level < SCROLL.maxLevel) {
        this.levelTimer++;
        if (this.levelTimer >= SCROLL.levelUpFrames) {
          this.level++;
          this.levelTimer = 0;
          speedUp = true;
        }
      }
      this.y += this.speed;
    }
    const headY = playerFeetY + PLAYER_H;
    const fromTop = this.top - headY;
    const zone = SCROLL.catchUpZone * VIEW_H;
    if (fromTop < zone) this.y += (zone - fromTop) * SCROLL.catchUpRate;
    return { started, speedUp };
  }

  isBelowView(playerFeetY: number): boolean {
    return playerFeetY + PLAYER_H < this.y;
  }
}
