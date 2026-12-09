import { CALLOUTS, VIEW_H, VIEW_W } from '../config';
import { clamp01, easeOutBack } from '../util/math';
import type { RenderFrame } from './Renderer';
import { drawPenguin } from './penguin';
import { themeForFloor } from './themes';

const FONT = '"Trebuchet MS", "Avenir Next", system-ui, sans-serif';
const TIER_COLORS = ['#9be7ff', '#7dffb2', '#ffe066', '#ffb347', '#ff7b7b', '#ff6ad5', '#c77dff', '#8f9bff', '#5df2ff', '#ffffff'];

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string | CanvasGradient,
  opts: { align?: CanvasTextAlign; stroke?: string; strokeW?: number; weight?: string } = {},
): void {
  const { align = 'center', stroke = '#0b1426', strokeW = Math.max(2, size / 7), weight = 'bold' } = opts;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(8,16,32,0.82)';
  ctx.strokeStyle = 'rgba(160,220,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

export function drawHud(f: RenderFrame): void {
  const { game } = f;
  switch (game.state) {
    case 'title':
      drawTitle(f);
      return;
    case 'playing':
    case 'dying':
      drawPlayHud(f);
      break;
    case 'paused':
      drawPlayHud(f);
      drawPaused(f);
      break;
    case 'gameover':
      drawPlayHud(f);
      drawGameOver(f);
      break;
  }
  if (game.debug) drawDebug(f);
}

function drawPlayHud(f: RenderFrame): void {
  const { ctx, game, time } = f;
  const accent = themeForFloor(game.highestFloor).accent;

  // Score + floor (top right, inside the tower).
  text(ctx, game.score.toLocaleString('en-US'), VIEW_W - 46, 32, 30, '#ffffff', { align: 'right' });
  text(ctx, `FLOOR ${game.highestFloor}`, VIEW_W - 46, 62, 16, accent, { align: 'right' });

  drawClock(f);
  drawComboMeter(f);

  // Banners (speed-up, milestones).
  let by = 118;
  for (const b of game.banners) {
    const t = 1 - b.life / b.max;
    const appear = easeOutBack(clamp01(t * 6));
    const fade = clamp01(b.life / 20);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(VIEW_W / 2, by);
    ctx.scale(appear, appear);
    const flash = Math.floor(time / 6) % 2 === 0 ? b.color : '#ffffff';
    text(ctx, b.text, 0, 0, b.text.length > 12 ? 22 : 34, flash);
    ctx.restore();
    by += 44;
  }

  // Combo callouts.
  for (const c of game.callouts) {
    const t = 1 - c.life / c.max;
    const pop = easeOutBack(clamp01(t * 5));
    const fade = clamp01(c.life / 25);
    const color = TIER_COLORS[Math.min(c.tier, TIER_COLORS.length - 1)]!;
    const size = 34 + c.tier * 3;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(VIEW_W / 2, VIEW_H * 0.36 - t * 30);
    ctx.rotate(Math.sin(time * 0.15) * 0.04 * (1 + c.tier * 0.2));
    ctx.scale(pop, pop);
    let fill: string | CanvasGradient = color;
    if (c.tier >= CALLOUTS.length - 3) {
      const g = ctx.createLinearGradient(-120, 0, 120, 0);
      const hue = (time * 4) % 360;
      g.addColorStop(0, `hsl(${hue},100%,70%)`);
      g.addColorStop(0.5, `hsl(${(hue + 120) % 360},100%,75%)`);
      g.addColorStop(1, `hsl(${(hue + 240) % 360},100%,70%)`);
      fill = g;
    }
    text(ctx, c.text, 0, 0, size, fill, { strokeW: 7 });
    text(ctx, c.sub, 0, size * 0.85, 16, '#ffffff');
    ctx.restore();
  }

  if (f.game.state === 'playing' && game.highestFloor === 0 && game.runFrames < 360) {
    ctx.save();
    ctx.globalAlpha = clamp01((360 - game.runFrames) / 60);
    text(ctx, 'Build speed, then jump!', VIEW_W / 2, VIEW_H * 0.3, 20, '#ffffff');
    text(ctx, 'Faster runs = higher jumps', VIEW_W / 2, VIEW_H * 0.3 + 28, 15, '#cfe8ff');
    ctx.restore();
  }
}

/** Speed clock: the hand sweeps toward the next speed-up; level shown in the middle. */
function drawClock(f: RenderFrame): void {
  const { ctx, game } = f;
  const cam = game.camera;
  const cx = 70;
  const cy = 46;
  const r = 24;
  ctx.save();
  ctx.fillStyle = 'rgba(8,16,32,0.75)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.fill();
  const flash = game.clockFlash;
  ctx.strokeStyle = flash > 0 && Math.floor(game.frame / 5) % 2 === 0 ? '#ff5d73' : '#cfe8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Progress wedge.
  if (cam.scrolling) {
    ctx.fillStyle = 'rgba(255,93,115,0.45)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r - 3, -Math.PI / 2, -Math.PI / 2 + cam.clockFraction * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  // Ticks.
  ctx.strokeStyle = 'rgba(207,232,255,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  // Hand.
  const a = -Math.PI / 2 + cam.clockFraction * Math.PI * 2;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
  ctx.stroke();
  ctx.restore();
  text(ctx, cam.scrolling ? `x${cam.level}` : 'GO', cx, cy + r + 14, 13, '#cfe8ff', { strokeW: 3 });
}

/** Vertical combo meter over the left pillar: timer bar + running floor count. */
function drawComboMeter(f: RenderFrame): void {
  const { ctx, game } = f;
  const combo = game.combo;
  const x = 7;
  const y = 150;
  const w = 18;
  const h = 300;
  ctx.fillStyle = 'rgba(8,16,32,0.7)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 9);
  ctx.fill();
  const frac = combo.timeFraction;
  if (frac > 0) {
    const fh = h * frac;
    const g = ctx.createLinearGradient(0, y + h, 0, y);
    g.addColorStop(0, '#5df2ff');
    g.addColorStop(0.6, '#ffe066');
    g.addColorStop(1, '#ff5d73');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y + h - fh, w, fh, 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(207,232,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 9);
  ctx.stroke();

  if (combo.active) {
    const s = 1 + game.comboPulse * 0.5;
    ctx.save();
    ctx.translate(x + w / 2 + 4, y - 22);
    ctx.scale(s, s);
    text(ctx, String(combo.floors), 0, 0, 22, '#ffe066', { align: 'center' });
    ctx.restore();
    text(ctx, 'COMBO', x + w / 2 + 2, y + h + 16, 10, '#cfe8ff', { strokeW: 3 });
  }
  if (combo.best > 0) {
    text(ctx, `BEST ${combo.best}`, x + w / 2 + 2, y + h + 32, 10, '#9fb6d4', { strokeW: 3 });
  }
}

function drawTitle(f: RenderFrame): void {
  const { ctx, game, time, touch } = f;
  ctx.fillStyle = 'rgba(5,12,26,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const bob = Math.sin(time * 0.05) * 4;
  const g = ctx.createLinearGradient(0, 70, 0, 200);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#bfefff');
  g.addColorStop(1, '#5fc9f0');
  ctx.save();
  ctx.translate(VIEW_W / 2, 95 + bob);
  ctx.rotate(-0.04);
  text(ctx, 'SLIPPY', 0, 0, 68, g, { strokeW: 10, stroke: '#0b2340' });
  ctx.restore();
  ctx.save();
  ctx.translate(VIEW_W / 2, 165 - bob);
  ctx.rotate(0.03);
  text(ctx, 'TOWER', 0, 0, 68, g, { strokeW: 10, stroke: '#0b2340' });
  ctx.restore();
  text(ctx, "Run fast. Jump high. Don't look down.", VIEW_W / 2, 220, 16, '#cfe8ff', { strokeW: 4 });

  // Big hero.
  ctx.save();
  ctx.translate(VIEW_W / 2, 360);
  ctx.scale(2.6, 2.6);
  const phase = time * 0.05;
  const hop = Math.max(0, Math.sin(phase)) * 10;
  drawPenguin(
    ctx,
    0,
    -hop,
    {
      facing: Math.sin(phase * 0.25) > 0 ? 1 : -1,
      pose: hop > 1 ? 'jump' : 'idle',
      runPhase: 0,
      squash: hop < 1 ? 0.12 : -0.05,
      angle: 0,
      vx: 0,
      vy: hop > 1 ? 5 : 0,
      teeterSide: 0,
      speedRatio: 0.4,
    },
    time,
  );
  ctx.restore();

  if (Math.floor(time / 30) % 2 === 0) {
    text(ctx, touch ? 'TAP TO START' : 'PRESS SPACE TO START', VIEW_W / 2, 410, 24, '#ffe066', { strokeW: 6 });
  }
  if (!touch) {
    text(ctx, '←  →  run     SPACE  jump     P  pause     M  mute', VIEW_W / 2, 444, 13, '#cfe8ff', {
      strokeW: 3,
    });
  }

  // High scores.
  const list = game.tableCache.slice(0, 5);
  panel(ctx, 70, 470, VIEW_W - 140, 200);
  text(ctx, 'BEST CLIMBERS', VIEW_W / 2, 494, 18, '#ffe066', { strokeW: 4 });
  if (list.length === 0) {
    text(ctx, 'No scores yet. Be the first!', VIEW_W / 2, 570, 15, '#cfe8ff', { strokeW: 3 });
  }
  list.forEach((e, i) => {
    const y = 528 + i * 28;
    text(ctx, `${i + 1}.`, 100, y, 15, '#9fb6d4', { align: 'left', strokeW: 3 });
    text(ctx, e.name, 126, y, 15, '#ffffff', { align: 'left', strokeW: 3 });
    text(ctx, `F${e.floor}`, 300, y, 13, '#9fb6d4', { align: 'right', strokeW: 3 });
    text(ctx, e.score.toLocaleString('en-US'), VIEW_W - 92, y, 15, '#ffe066', { align: 'right', strokeW: 3 });
  });
}

/** The pause screen's "title screen" button, in view coordinates (main.ts hit-tests taps and clicks on it). */
export const PAUSE_HOME_BUTTON = { x: VIEW_W / 2 - 110, y: VIEW_H / 2 + 70, w: 220, h: 48 };

function drawPaused(f: RenderFrame): void {
  const { ctx, touch } = f;
  ctx.fillStyle = 'rgba(5,12,26,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 20, 52, '#ffffff', { strokeW: 8 });
  text(ctx, touch ? 'Tap to resume' : 'Press P or SPACE to resume', VIEW_W / 2, VIEW_H / 2 + 30, 18, '#cfe8ff');
  const b = PAUSE_HOME_BUTTON;
  panel(ctx, b.x, b.y, b.w, b.h);
  text(ctx, touch ? 'TITLE SCREEN' : 'Q  TITLE SCREEN', VIEW_W / 2, b.y + b.h / 2, 18, '#ffe066', { strokeW: 4 });
}

function drawGameOver(f: RenderFrame): void {
  const { ctx, game, time, touch } = f;
  const r = game.result;
  if (!r) return;
  ctx.fillStyle = 'rgba(5,12,26,0.65)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'GAME OVER', VIEW_W / 2, 80, 50, '#ff7b7b', { strokeW: 8 });

  panel(ctx, 50, 120, VIEW_W - 100, 120);
  text(ctx, r.score.toLocaleString('en-US'), VIEW_W / 2, 158, 40, '#ffe066', { strokeW: 6 });
  const stats = [
    ['FLOOR', String(r.floor)],
    ['BEST COMBO', String(r.bestCombo)],
    ['TIME', `${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}`],
  ];
  stats.forEach(([k, v], i) => {
    const x = 110 + i * 130;
    text(ctx, k!, x, 196, 11, '#9fb6d4', { strokeW: 3 });
    text(ctx, v!, x, 218, 20, '#ffffff', { strokeW: 4 });
  });

  if (r.awaitingName) {
    text(ctx, 'NEW HIGH SCORE!', VIEW_W / 2, 280, 26, '#7dffb2', { strokeW: 5 });
    return; // DOM name entry is showing.
  }
  if (r.qualifies && r.rank < 0) {
    text(ctx, "Couldn't save your score on this device", VIEW_W / 2, 610, 13, '#ff7b7b', { strokeW: 3 });
  }

  const list = game.tableCache;
  panel(ctx, 50, 260, VIEW_W - 100, 340);
  text(ctx, 'HIGH SCORES', VIEW_W / 2, 284, 18, '#ffe066', { strokeW: 4 });
  if (list.length === 0) text(ctx, 'No scores yet', VIEW_W / 2, 400, 15, '#cfe8ff');
  list.forEach((e, i) => {
    const y = 316 + i * 27;
    const mine = i === r.rank;
    if (mine) {
      ctx.fillStyle = `rgba(125,255,178,${0.18 + 0.1 * Math.sin(time * 0.15)})`;
      ctx.fillRect(60, y - 12, VIEW_W - 120, 24);
    }
    const c = mine ? '#7dffb2' : '#ffffff';
    text(ctx, `${i + 1}.`, 72, y, 14, '#9fb6d4', { align: 'left', strokeW: 3 });
    text(ctx, e.name, 100, y, 14, c, { align: 'left', strokeW: 3 });
    text(ctx, `F${e.floor}`, 268, y, 12, '#9fb6d4', { align: 'right', strokeW: 3 });
    text(ctx, `C${e.bestCombo}`, 318, y, 12, '#9fb6d4', { align: 'right', strokeW: 3 });
    text(ctx, e.score.toLocaleString('en-US'), VIEW_W - 66, y, 14, mine ? c : '#ffe066', { align: 'right', strokeW: 3 });
  });

  if (Math.floor(time / 30) % 2 === 0) {
    text(ctx, touch ? 'TAP TO PLAY AGAIN' : 'SPACE TO PLAY AGAIN', VIEW_W / 2, 630, 22, '#ffe066', { strokeW: 5 });
  }
  if (!touch) text(ctx, 'ESC or Q for title screen', VIEW_W / 2, 662, 13, '#9fb6d4', { strokeW: 3 });
}

function drawDebug(f: RenderFrame): void {
  const { ctx, game, fps } = f;
  const p = game.player;
  const lines = [
    `fps ${fps.toFixed(0)}  seed ${game.seed}`,
    `x ${p.x.toFixed(1)} y ${p.y.toFixed(1)}`,
    `vx ${p.vx.toFixed(2)} vy ${p.vy.toFixed(2)}`,
    `floor ${p.floorIndex} high ${game.highestFloor} ${p.grounded ? 'G' : 'A'} ${p.pose}`,
    `combo ${game.combo.floors}/${game.combo.jumps} t${game.combo.timer}`,
    `scroll L${game.camera.level} ${game.camera.speed.toFixed(2)} cam ${game.camera.y.toFixed(0)}`,
    'ENTER: warp +25 floors',
  ];
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(40, VIEW_H - 14 - lines.length * 14, 250, lines.length * 14 + 8);
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#7dffb2';
  lines.forEach((l, i) => ctx.fillText(l, 46, VIEW_H - 10 - lines.length * 14 + i * 14));
}
