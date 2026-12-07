import type { Pose } from '../game/Player';

export interface PenguinView {
  facing: 1 | -1;
  pose: Pose;
  runPhase: number;
  squash: number;
  angle: number;
  vx: number;
  vy: number;
  teeterSide: -1 | 0 | 1;
  speedRatio: number;
  dead?: boolean;
}

const INK = '#16213a';
const INK_LIGHT = '#2a3a5e';
const BELLY = '#f8f4ea';
const ORANGE = '#ff9f1c';
const ORANGE_DARK = '#d9770a';
const SCARF = '#e63946';
const SCARF_DARK = '#b5202d';

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

/**
 * Draws the penguin with its feet centred at canvas (sx, sy).
 * Drawn facing right; mirrored for facing left. Roughly 30x44 px.
 */
export function drawPenguin(ctx: CanvasRenderingContext2D, sx: number, sy: number, v: PenguinView, time: number): void {
  const { facing, pose } = v;
  ctx.save();
  ctx.translate(sx, sy);

  // Spin around the body centre.
  if (v.angle !== 0) {
    ctx.translate(0, -22);
    ctx.rotate(v.angle);
    ctx.translate(0, 22);
  }
  // Squash & stretch anchored at the feet.
  const sq = v.squash;
  ctx.scale(1 + sq * 0.8, 1 - sq);
  // Lean into the run.
  let lean = Math.max(-0.28, Math.min(0.28, v.vx * 0.022));
  if (pose === 'skid') lean = -lean * 1.4;
  if (pose === 'teeter') lean = v.teeterSide * 0.12 * Math.sin(time * 0.5);
  ctx.rotate(lean);
  ctx.scale(facing, 1);

  // ---- Limb animation parameters ------------------------------------------
  let footA = 0;
  let footB = 0;
  let flipBack = 0.3;
  let flipFront = 0.2;
  const air = pose === 'jump' || pose === 'fall' || pose === 'spin';
  if (pose === 'run' || pose === 'skid') {
    footA = Math.sin(v.runPhase) * 4;
    footB = -footA;
    flipBack = 0.4 + Math.sin(v.runPhase) * 0.5;
    flipFront = 0.4 - Math.sin(v.runPhase) * 0.5;
  } else if (pose === 'jump') {
    flipBack = -0.9;
    flipFront = -1.1;
    footA = 2;
    footB = -2;
  } else if (pose === 'fall') {
    const f = Math.sin(time * 0.6) * 0.4;
    flipBack = -0.5 + f;
    flipFront = -0.6 - f;
  } else if (pose === 'spin') {
    flipBack = -1.4;
    flipFront = -1.4;
  } else if (pose === 'teeter') {
    flipBack = -1.2 + Math.sin(time * 0.9) * 1.1;
    flipFront = -1.2 + Math.cos(time * 0.9) * 1.1;
  } else {
    const breathe = Math.sin(time * 0.08) * 0.08;
    flipBack += breathe;
    flipFront -= breathe;
  }

  // ---- Scarf tail (behind body) ---------------------------------------------
  const tailLen = 12 + v.speedRatio * 12 + (air ? 4 : 0);
  const lift = Math.max(-8, Math.min(8, -v.vy * 0.5));
  ctx.fillStyle = SCARF;
  ctx.beginPath();
  ctx.moveTo(-6, -28);
  const segs = 5;
  const pts: Array<[number, number]> = [];
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const wave = Math.sin(time * 0.35 - i * 1.1) * (1.5 + v.speedRatio * 2.5) * t;
    pts.push([-6 - tailLen * t, -27 + lift * t + wave + t * 3]);
  }
  for (const [x, y] of pts) ctx.lineTo(x, y - 2.5);
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i]![0], pts[i]![1] + 2.5);
  ctx.lineTo(-6, -23);
  ctx.closePath();
  ctx.fill();
  // Tail fringe
  const end = pts[pts.length - 1]!;
  ctx.fillStyle = SCARF_DARK;
  ctx.fillRect(end[0] - 2, end[1] - 3, 2, 6);

  // ---- Feet -------------------------------------------------------------------
  ctx.fillStyle = ORANGE_DARK;
  ellipse(ctx, -5 + footB, -2.5, 6, 3);
  ctx.fill();
  ctx.fillStyle = ORANGE;
  ellipse(ctx, 5 + footA, -2.5, 6.5, 3.2);
  ctx.fill();

  // ---- Back flipper -------------------------------------------------------------
  ctx.fillStyle = INK;
  ctx.save();
  ctx.translate(-11, -27);
  ctx.rotate(flipBack);
  ellipse(ctx, 0, 8, 3.5, 9);
  ctx.fill();
  ctx.restore();

  // ---- Body ------------------------------------------------------------------------
  ctx.fillStyle = INK;
  ellipse(ctx, 0, -22, 14, 20);
  ctx.fill();
  // Body sheen
  ctx.fillStyle = INK_LIGHT;
  ellipse(ctx, -6, -30, 4, 7, -0.4);
  ctx.fill();
  // Belly
  ctx.fillStyle = BELLY;
  ellipse(ctx, 4, -17, 9, 13.5);
  ctx.fill();
  // Face patch
  ellipse(ctx, 7, -30, 7, 6);
  ctx.fill();

  // ---- Scarf band (clipped to body) -----------------------------------------------
  ctx.save();
  ellipse(ctx, 0, -22, 14.5, 20.5);
  ctx.clip();
  ctx.fillStyle = SCARF;
  ctx.fillRect(-16, -26.5, 32, 5.5);
  ctx.fillStyle = SCARF_DARK;
  ctx.fillRect(-16, -21.5, 32, 1.2);
  ctx.restore();
  ctx.fillStyle = SCARF;
  ellipse(ctx, -7, -24, 3.2, 3.2);
  ctx.fill();

  // ---- Eyes -----------------------------------------------------------------------
  const blink = Math.floor(time) % 200 < 6 && pose === 'idle';
  if (v.dead) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (const ex of [5, 11]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2, -33);
      ctx.lineTo(ex + 2, -29);
      ctx.moveTo(ex + 2, -33);
      ctx.lineTo(ex - 2, -29);
      ctx.stroke();
    }
  } else if (pose === 'spin' || blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const ex of [5, 11]) {
      ctx.beginPath();
      if (blink) {
        ctx.moveTo(ex - 2.2, -31);
        ctx.lineTo(ex + 2.2, -31);
      } else {
        ctx.arc(ex, -30, 2.4, Math.PI * 1.1, Math.PI * 1.9);
      }
      ctx.stroke();
    }
  } else {
    const wide = pose === 'fall' && v.vy < -10 ? 1.2 : pose === 'teeter' ? 1.25 : 1;
    const look = pose === 'fall' ? 1 : 0;
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, 5, -31, 2.9 * wide, 3.3 * wide);
    ctx.fill();
    ellipse(ctx, 11, -31, 2.6 * wide, 3.1 * wide);
    ctx.fill();
    ctx.fillStyle = INK;
    ellipse(ctx, 6.2, -30.6 + look, 1.5, 1.8);
    ctx.fill();
    ellipse(ctx, 12, -30.6 + look, 1.4, 1.7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, 6.7, -31.4 + look, 0.5, 0.5);
    ctx.fill();
  }

  // Cheek
  ctx.fillStyle = 'rgba(255,120,140,0.45)';
  ellipse(ctx, 12.5, -26.5, 2.2, 1.4);
  ctx.fill();

  // ---- Beak -----------------------------------------------------------------------
  const open = pose === 'jump' || pose === 'spin' || pose === 'teeter' ? 1.5 : 0;
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(13, -29.5);
  ctx.quadraticCurveTo(20, -28.5 - open * 0.3, 21, -27.5);
  ctx.lineTo(13, -26.5);
  ctx.closePath();
  ctx.fill();
  if (open) {
    ctx.fillStyle = ORANGE_DARK;
    ctx.beginPath();
    ctx.moveTo(13, -26);
    ctx.lineTo(19, -25.5 + open);
    ctx.lineTo(13, -24.5 + open * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  // ---- Front flipper --------------------------------------------------------------
  ctx.fillStyle = INK;
  ctx.save();
  ctx.translate(-3, -25);
  ctx.rotate(flipFront);
  ellipse(ctx, 0, 8, 3.4, 9);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
