import { PHYS, PLAYER_W } from '../config';
import { clamp } from '../util/math';
import { feetOverlap, findLanding, resolveWalls } from './collision';
import type { Tower } from './Tower';

export interface Controls {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  /** True only on the step the jump button went down. */
  jumpPressed: boolean;
}

export type PlayerEvent =
  | { type: 'jump'; power: number; spin: boolean }
  | { type: 'land'; floor: number; impact: number }
  | { type: 'wall'; speed: number; grounded: boolean };

export type Pose = 'idle' | 'run' | 'skid' | 'jump' | 'fall' | 'spin' | 'teeter';

const HALF_W = PLAYER_W / 2;
const TAU = Math.PI * 2;

export class Player {
  /** Centre x of the body. */
  x = 0;
  /** World y of the feet. */
  y = 0;
  vx = 0;
  vy = 0;
  prevX = 0;
  prevY = 0;
  grounded = true;
  floorIndex = 0;
  facing: 1 | -1 = 1;

  private coyote = 0;
  private jumpBuffer = 0;

  // Animation state (cosmetic only).
  pose: Pose = 'idle';
  runPhase = 0;
  squash = 0;
  spinning = false;
  angle = 0;
  teeterSide: -1 | 0 | 1 = 0;
  airFrames = 0;

  reset(x: number, y: number): void {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = this.vy = 0;
    this.grounded = true;
    this.floorIndex = 0;
    this.facing = 1;
    this.coyote = this.jumpBuffer = 0;
    this.pose = 'idle';
    this.runPhase = this.squash = this.angle = 0;
    this.spinning = false;
    this.teeterSide = 0;
    this.airFrames = 0;
  }

  get speedRatio(): number {
    return Math.abs(this.vx) / PHYS.maxRunSpeed;
  }

  update(c: Controls, tower: Tower, events: PlayerEvent[]): void {
    this.prevX = this.x;
    this.prevY = this.y;

    // --- Horizontal ---------------------------------------------------------
    const dir = (c.right ? 1 : 0) - (c.left ? 1 : 0);
    if (dir !== 0) this.facing = dir as 1 | -1;
    if (this.grounded) {
      if (dir !== 0) {
        const against = this.vx !== 0 && Math.sign(this.vx) !== dir;
        this.vx += dir * PHYS.groundAccel * (against ? PHYS.skidMultiplier : 1);
      } else {
        this.vx *= PHYS.groundFriction;
        if (Math.abs(this.vx) < 0.05) this.vx = 0;
      }
    } else {
      if (dir !== 0) this.vx += dir * PHYS.airAccel;
      this.vx *= PHYS.airDrag;
    }
    this.vx = clamp(this.vx, -PHYS.maxRunSpeed, PHYS.maxRunSpeed);
    this.x += this.vx;

    const preWallVx = this.vx;
    const wall = resolveWalls(this.x, this.vx, HALF_W, this.grounded);
    this.x = wall.x;
    this.vx = wall.vx;
    if (wall.bounced) {
      if (this.grounded && Math.abs(preWallVx) < 2) this.vx = 0;
      else {
        this.facing = this.vx > 0 ? 1 : -1;
        events.push({ type: 'wall', speed: Math.abs(preWallVx), grounded: this.grounded });
      }
    }

    // --- Jump ---------------------------------------------------------------
    if (c.jumpPressed) this.jumpBuffer = PHYS.jumpBufferFrames;
    if (this.grounded) this.coyote = PHYS.coyoteFrames;
    const wantsJump = this.jumpBuffer > 0 || (c.jumpHeld && this.grounded);
    if (wantsJump && (this.grounded || this.coyote > 0)) {
      this.vy = PHYS.jumpBase + PHYS.jumpSpeedFactor * Math.abs(this.vx);
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.airFrames = 0;
      this.spinning = this.vy >= PHYS.spinThreshold;
      this.squash = -0.25;
      events.push({ type: 'jump', power: this.vy, spin: this.spinning });
    }
    if (this.jumpBuffer > 0) this.jumpBuffer--;

    // --- Vertical -----------------------------------------------------------
    if (this.grounded) {
      const f = tower.getFloor(this.floorIndex);
      if (!feetOverlap(this.x, f)) {
        this.grounded = false;
        this.vy = 0;
        this.airFrames = 0;
      }
    }
    if (!this.grounded) {
      this.airFrames++;
      if (this.coyote > 0) this.coyote--;
      this.vy = Math.max(this.vy - PHYS.gravity, -PHYS.maxFall);
      const newY = this.y + this.vy;
      const landing =
        this.vy <= 0 ? findLanding(this.x, this.y, newY, this.vy, tower.floorsInRange(newY, this.y)) : null;
      if (landing) {
        const impact = -this.vy;
        this.y = landing.y;
        this.vy = 0;
        this.grounded = true;
        this.floorIndex = landing.index;
        this.squash = Math.min(0.35, impact / 45);
        if (this.spinning) {
          this.spinning = false;
          this.angle = ((this.angle % TAU) + TAU + Math.PI) % TAU - Math.PI;
        }
        events.push({ type: 'land', floor: landing.index, impact });
      } else {
        this.y = newY;
      }
    }

    this.animate(dir, tower);
  }

  private animate(dir: number, tower: Tower): void {
    this.squash *= 0.8;
    if (Math.abs(this.squash) < 0.01) this.squash = 0;

    if (this.spinning) {
      this.angle += 0.32 * this.facing;
    } else {
      this.angle *= 0.6;
      if (Math.abs(this.angle) < 0.01) this.angle = 0;
    }

    this.teeterSide = 0;
    if (!this.grounded) {
      this.pose = this.spinning ? 'spin' : this.vy > 0 ? 'jump' : 'fall';
      return;
    }
    const speed = Math.abs(this.vx);
    this.runPhase += speed * 0.09;
    if (dir !== 0 && this.vx !== 0 && Math.sign(this.vx) !== dir && speed > 2) {
      this.pose = 'skid';
    } else if (speed > 0.4) {
      this.pose = 'run';
    } else {
      const f = tower.getFloor(this.floorIndex);
      if (!f.fullWidth && this.x < f.x + PHYS.teeterMargin) this.teeterSide = -1;
      else if (!f.fullWidth && this.x > f.x + f.w - PHYS.teeterMargin) this.teeterSide = 1;
      this.pose = this.teeterSide !== 0 ? 'teeter' : 'idle';
    }
  }
}
