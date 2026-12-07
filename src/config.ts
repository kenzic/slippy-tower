// All gameplay tuning lives here. Units: pixels and frames at a fixed 60 Hz step.
// World y points UP (floor 0 sits at y = 0); the renderer flips it.

export const VIEW_W = 480;
export const VIEW_H = 720;
export const STEP_HZ = 60;
export const MAX_STEPS_PER_FRAME = 5;

export const WALL_LEFT = 32;
export const WALL_RIGHT = 448;
export const INTERIOR_W = WALL_RIGHT - WALL_LEFT;

export const FLOOR_SPACING = 80;
export const FLOOR_THICKNESS = 16;
/** Floor 0's top sits this far above the bottom edge of the starting view. */
export const GROUND_SCREEN_OFFSET = 70;

export const PLAYER_W = 30;
export const PLAYER_H = 44;

export const PHYS = {
  groundAccel: 0.35,
  /** Multiplier on accel when pushing against the current velocity on the ground. */
  skidMultiplier: 2,
  maxRunSpeed: 10,
  /** Per-frame velocity multiplier on the ground with no input (icy = close to 1). */
  groundFriction: 0.94,
  airAccel: 0.25,
  airDrag: 0.99,
  gravity: 0.6,
  maxFall: 18,
  jumpBase: 12,
  jumpSpeedFactor: 1.1,
  /** Holding jump has no effect on height; releasing early does not cut it (genre-faithful). */
  coyoteFrames: 6,
  jumpBufferFrames: 6,
  airWallBounce: 1.0,
  groundWallBounce: 0.6,
  /** Jumps launched at or above this vertical speed make the hero spin. */
  spinThreshold: 20,
  /** Distance from a platform edge (feet centre beyond edge) that triggers the teeter pose. */
  teeterMargin: 4,
} as const;

export const GEN = {
  maxWidthStart: 300,
  maxWidthEnd: 120,
  /** Floor index at which platforms reach their narrowest. */
  narrowByFloor: 800,
  minWidthRatio: 0.55,
  minWidthAbs: 70,
  /** Every Nth floor spans the full interior. */
  fullWidthEvery: 100,
  signEvery: 10,
  themeEvery: 100,
} as const;

export const SCROLL = {
  startFloor: 5,
  baseSpeed: 0.6,
  speedPerLevel: 0.5,
  levelUpFrames: 30 * STEP_HZ,
  maxLevel: 10,
  /** If the player's head is within this fraction of the view top, the camera catches up. */
  catchUpZone: 0.35,
  catchUpRate: 0.12,
} as const;

export const COMBO = {
  timerFrames: 180,
  minFloors: 4,
  minJumps: 2,
  /** A single landing must gain at least this many floors to count toward a combo. */
  minFloorsPerJump: 2,
} as const;

export const SCORE_PER_FLOOR = 10;

export const CALLOUTS: ReadonlyArray<{ min: number; text: string }> = [
  { min: 200, text: 'UNTHAWABLE!' },
  { min: 140, text: 'ICE AGE!' },
  { min: 100, text: 'ABSOLUTE ZERO!' },
  { min: 70, text: 'POLAR VORTEX!' },
  { min: 50, text: 'BLIZZARD!' },
  { min: 35, text: 'AVALANCHE!' },
  { min: 25, text: 'GLACIAL!' },
  { min: 15, text: 'FROSTY!' },
  { min: 7, text: 'SLICK!' },
  { min: 4, text: 'NICE!' },
];

export const HIGH_SCORE_SLOTS = 10;
export const STORAGE_PREFIX = 'slippy-tower:';
