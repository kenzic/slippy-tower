import { FLOOR_SPACING, FLOOR_THICKNESS, GEN, VIEW_H, VIEW_W, WALL_LEFT, WALL_RIGHT } from '../config';
import type { Game } from '../game/Game';
import type { Floor } from '../game/Tower';
import { hashSeed, mulberry32 } from '../util/rng';
import { lerp } from '../util/math';
import { drawHud } from './hud';
import { drawPenguin } from './penguin';
import { mixColor, THEMES, themeForFloor, themeIndexForFloor, type Theme, withAlpha } from './themes';

const BRICK_W = 52;
const BRICK_H = 26;
const BLOCK_H = 40;

export interface RenderFrame {
  ctx: CanvasRenderingContext2D;
  game: Game;
  /** Interpolation factor between the previous and current simulation step. */
  alpha: number;
  camY: number;
  time: number;
  toScreenY: (worldY: number) => number;
  fps: number;
  touch: boolean;
}

export class Renderer {
  private fps = 60;
  private lastT = performance.now();

  constructor(
    private ctx: CanvasRenderingContext2D,
    private isTouch: () => boolean,
  ) {}

  render(game: Game, alpha: number): void {
    const now = performance.now();
    const dt = now - this.lastT;
    this.lastT = now;
    if (dt > 0) this.fps = lerp(this.fps, 1000 / dt, 0.05);

    const ctx = this.ctx;
    const cam = game.camera;
    const camY = lerp(cam.prevY, cam.y, alpha);
    const toScreenY = (y: number): number => VIEW_H - (y - camY);
    const time = game.frame + alpha;
    const f: RenderFrame = { ctx, game, alpha, camY, time, toScreenY, fps: this.fps, touch: this.isTouch() };

    this.drawBackdrop(f);
    this.drawInnerWall(f);
    this.drawFloors(f);
    this.drawPlayer(f);
    game.particles.draw(ctx, toScreenY);
    this.drawPillars(f);
    drawHud(f);
  }

  /** Theme blend for the backdrop: crossfades over the 8 floors around each 100-floor boundary. */
  private backdropTheme(camY: number): { a: Theme; b: Theme; t: number } {
    const centerFloor = (camY + VIEW_H / 2) / FLOOR_SPACING;
    const idx = themeIndexForFloor(centerFloor);
    const into = centerFloor - Math.floor(centerFloor / GEN.themeEvery) * GEN.themeEvery;
    const a = THEMES[idx]!;
    if (centerFloor >= GEN.themeEvery && into < 4) {
      const prev = THEMES[(idx + THEMES.length - 1) % THEMES.length]!;
      return { a: prev, b: a, t: 0.5 + into / 8 };
    }
    if (into > GEN.themeEvery - 4) {
      const next = THEMES[(idx + 1) % THEMES.length]!;
      return { a, b: next, t: (into - (GEN.themeEvery - 4)) / 8 };
    }
    return { a, b: a, t: 0 };
  }

  private drawBackdrop(f: RenderFrame): void {
    const { ctx, camY, time } = f;
    const { a, b, t } = this.backdropTheme(camY);
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, mixColor(a.skyTop, b.skyTop, t));
    g.addColorStop(1, mixColor(a.skyBottom, b.skyBottom, t));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const decor = t < 0.5 ? a.decor : b.decor;
    const theme = t < 0.5 ? a : b;
    const par = camY * 0.15;
    const rnd = mulberry32(1234);
    ctx.save();
    switch (decor) {
      case 'stars':
        for (let i = 0; i < 70; i++) {
          const x = rnd() * VIEW_W;
          const y = (rnd() * VIEW_H * 1.5 + par) % (VIEW_H * 1.5);
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.03 + i));
          ctx.globalAlpha = tw * 0.8;
          ctx.fillStyle = theme.particle;
          const s = rnd() < 0.15 ? 2.5 : 1.5;
          ctx.fillRect(x, y - VIEW_H * 0.25, s, s);
        }
        break;
      case 'aurora':
        ctx.globalCompositeOperation = 'lighter';
        for (let band = 0; band < 3; band++) {
          ctx.beginPath();
          const baseY = 120 + band * 110 + ((par * 0.5) % 60);
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= VIEW_W; x += 24) {
            ctx.lineTo(x, baseY + Math.sin(x * 0.012 + time * 0.01 + band) * 40);
          }
          ctx.lineTo(VIEW_W, baseY + 120);
          ctx.lineTo(0, baseY + 120);
          ctx.closePath();
          const ag = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 120);
          ag.addColorStop(0, withAlpha(band === 1 ? '#b388ff' : '#59ffa0', 0.22));
          ag.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = ag;
          ctx.fill();
        }
        break;
      case 'embers':
        for (let i = 0; i < 40; i++) {
          const x = (rnd() * VIEW_W + Math.sin(time * 0.02 + i) * 10) % VIEW_W;
          const y = VIEW_H - ((rnd() * VIEW_H + time * (0.4 + rnd() * 0.6) + par) % VIEW_H);
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = theme.particle;
          ctx.fillRect(x, y, 2, 2);
        }
        break;
      case 'bubbles':
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 25; i++) {
          const x = rnd() * VIEW_W;
          const r = 4 + rnd() * 10;
          const y = VIEW_H - ((rnd() * VIEW_H + time * 0.3 + par) % (VIEW_H + 40)) + 20;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case 'crystals':
        ctx.fillStyle = withAlpha(theme.particle, 0.12);
        for (let i = 0; i < 14; i++) {
          const x = rnd() * VIEW_W;
          const y = ((rnd() * VIEW_H * 1.4 + par * 0.6) % (VIEW_H * 1.4)) - VIEW_H * 0.2;
          const h = 30 + rnd() * 50;
          ctx.beginPath();
          ctx.moveTo(x, y - h);
          ctx.lineTo(x + h * 0.25, y);
          ctx.lineTo(x, y + h * 0.3);
          ctx.lineTo(x - h * 0.25, y);
          ctx.closePath();
          ctx.fill();
        }
        break;
      case 'snow':
        ctx.fillStyle = theme.particle;
        for (let i = 0; i < 60; i++) {
          const speed = 0.3 + rnd() * 0.7;
          const x = (rnd() * VIEW_W + Math.sin(time * 0.015 + i) * 12 + VIEW_W) % VIEW_W;
          const y = (rnd() * VIEW_H + time * speed + par * speed) % VIEW_H;
          ctx.globalAlpha = 0.25 + speed * 0.4;
          ctx.beginPath();
          ctx.arc(x, y, 1 + speed * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
    }
    ctx.restore();
  }

  /** Parallax brickwork inside the tower (moves at half the camera speed). */
  private drawInnerWall(f: RenderFrame): void {
    const { ctx, camY } = f;
    const { a, b, t } = this.backdropTheme(camY);
    const brick = mixColor(a.brick, b.brick, t);
    const line = mixColor(a.brickLine, b.brickLine, t);
    const par = camY * 0.5;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = brick;
    ctx.fillRect(WALL_LEFT, 0, WALL_RIGHT - WALL_LEFT, VIEW_H);
    ctx.fillStyle = line;
    const rowOffset = par % BRICK_H;
    const firstRow = Math.floor(par / BRICK_H);
    for (let r = -1; r <= VIEW_H / BRICK_H + 1; r++) {
      const y = VIEW_H - (r * BRICK_H - rowOffset) - BRICK_H;
      ctx.fillRect(WALL_LEFT, y, WALL_RIGHT - WALL_LEFT, 2);
      const shift = (firstRow + r) % 2 === 0 ? 0 : BRICK_W / 2;
      for (let x = WALL_LEFT + shift; x < WALL_RIGHT; x += BRICK_W) {
        ctx.fillRect(x, y, 2, BRICK_H);
      }
    }
    ctx.restore();
    // Soft vignette toward the pillars for depth.
    const vg = ctx.createLinearGradient(WALL_LEFT, 0, WALL_RIGHT, 0);
    vg.addColorStop(0, 'rgba(0,0,0,0.35)');
    vg.addColorStop(0.12, 'rgba(0,0,0,0)');
    vg.addColorStop(0.88, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vg;
    ctx.fillRect(WALL_LEFT, 0, WALL_RIGHT - WALL_LEFT, VIEW_H);
  }

  private drawFloors(f: RenderFrame): void {
    const { game, camY } = f;
    const floors = game.tower.floorsInRange(camY - FLOOR_SPACING, camY + VIEW_H + FLOOR_SPACING);
    for (const fl of floors) this.drawFloor(f, fl);
  }

  private drawFloor(f: RenderFrame, fl: Floor): void {
    const { ctx, toScreenY, game } = f;
    const th = themeForFloor(fl.index);
    const sy = toScreenY(fl.y);
    const rnd = mulberry32(hashSeed(game.seed ^ 0x5eed, fl.index));
    drawPlatform(ctx, fl.x, sy, fl.w, th, rnd, fl.fullWidth && fl.index > 0);
    if (fl.index % GEN.signEvery === 0 && fl.index > 0) this.drawSign(f, fl, sy, th);
  }

  private drawSign(f: RenderFrame, fl: Floor, sy: number, th: Theme): void {
    const { ctx } = f;
    const label = String(fl.index);
    ctx.font = 'bold 15px "Trebuchet MS", system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    const w = Math.max(36, tw + 16);
    const h = 22;
    const cx = fl.x + fl.w / 2;
    const top = sy + FLOOR_THICKNESS + 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 6, sy + FLOOR_THICKNESS - 2);
    ctx.lineTo(cx - w / 2 + 6, top);
    ctx.moveTo(cx + w / 2 - 6, sy + FLOOR_THICKNESS - 2);
    ctx.lineTo(cx + w / 2 - 6, top);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,20,40,0.85)';
    roundRect(ctx, cx - w / 2, top, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = th.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, top + h / 2 + 1);
  }

  private drawPlayer(f: RenderFrame): void {
    const { ctx, game, alpha, toScreenY, time } = f;
    if (game.state === 'title') return; // the title screen draws its own big hero
    const p = game.player;
    const x = lerp(p.prevX, p.x, alpha);
    const y = lerp(p.prevY, p.y, alpha);
    // Ground shadow.
    if (p.grounded) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, toScreenY(y) + 1, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPenguin(
      ctx,
      x,
      toScreenY(y),
      {
        facing: p.facing,
        pose: p.pose,
        runPhase: p.runPhase,
        squash: p.squash,
        angle: p.angle,
        vx: p.vx,
        vy: p.vy,
        teeterSide: p.teeterSide,
        speedRatio: p.speedRatio,
        dead: game.state === 'dying' || game.state === 'gameover',
      },
      time,
    );
  }

  /** Foreground side pillars, scrolling 1:1 with the world. */
  private drawPillars(f: RenderFrame): void {
    const { ctx, camY } = f;
    const { a, b, t } = this.backdropTheme(camY);
    const base = mixColor(a.pillar, b.pillar, t);
    const shade = mixColor(a.pillarShade, b.pillarShade, t);
    const light = mixColor(a.pillarLight, b.pillarLight, t);
    for (const [x0, x1, inner] of [
      [0, WALL_LEFT, WALL_LEFT - 5],
      [WALL_RIGHT, VIEW_W, WALL_RIGHT],
    ] as const) {
      ctx.fillStyle = base;
      ctx.fillRect(x0, 0, x1 - x0, VIEW_H);
      // Stone blocks.
      const off = camY % BLOCK_H;
      const first = Math.floor(camY / BLOCK_H);
      for (let r = -1; r <= VIEW_H / BLOCK_H + 1; r++) {
        const y = VIEW_H - (r * BLOCK_H - off) - BLOCK_H;
        ctx.fillStyle = shade;
        ctx.fillRect(x0, y + BLOCK_H - 3, x1 - x0, 3);
        ctx.fillStyle = light;
        ctx.fillRect(x0, y, x1 - x0, 2);
        if ((first + r) % 2 === 0) {
          ctx.fillStyle = shade;
          ctx.fillRect((x0 + x1) / 2, y, 2, BLOCK_H);
        }
      }
      // Inner edge highlight + shade for a rounded column look.
      ctx.fillStyle = shade;
      ctx.fillRect(inner, 0, 5, VIEW_H);
      ctx.fillStyle = light;
      ctx.fillRect(x0 === 0 ? 3 : VIEW_W - 6, 0, 3, VIEW_H);
    }
  }
}

/**
 * One icy platform: shadow, icicles, body, lumpy snow cap and glint. `sy` is the canvas y
 * of the walkable top. `rnd` decides icicle placement, so pass a seeded generator for stable art.
 */
export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  sy: number,
  w: number,
  th: Theme,
  rnd: () => number,
  milestone = false,
): void {
  const h = FLOOR_THICKNESS;
  // Drop shadow on the wall.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, x + 4, sy + 6, w, h, 6);
  ctx.fill();

  // Icicles hanging underneath.
  ctx.fillStyle = withAlpha(th.platTop, 0.85);
  const count = Math.max(1, Math.floor(w / 26));
  for (let i = 0; i < count; i++) {
    if (rnd() < 0.35) continue;
    const ix = x + 8 + rnd() * (w - 16);
    const ih = 5 + rnd() * 12;
    ctx.beginPath();
    ctx.moveTo(ix - 3, sy + h - 2);
    ctx.lineTo(ix + 3, sy + h - 2);
    ctx.lineTo(ix, sy + h + ih);
    ctx.closePath();
    ctx.fill();
  }

  // Body.
  ctx.fillStyle = th.platBody;
  roundRect(ctx, x, sy, w, h, 6);
  ctx.fill();
  ctx.fillStyle = th.platShade;
  roundRect(ctx, x, sy + h * 0.55, w, h * 0.45, { tl: 0, tr: 0, br: 6, bl: 6 });
  ctx.fill();
  // Snowy top cap with a lumpy edge.
  ctx.fillStyle = th.platTop;
  ctx.beginPath();
  ctx.moveTo(x + 3, sy + 5);
  const lumps = Math.max(2, Math.floor(w / 18));
  for (let i = 0; i <= lumps; i++) {
    const lx = x + 3 + ((w - 6) * i) / lumps;
    ctx.lineTo(lx, sy + 5 + (i % 2 === 0 ? 1.5 : 3.5));
  }
  ctx.lineTo(x + w - 3, sy);
  ctx.lineTo(x + 3, sy);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, x, sy - 1, w, 6, 4);
  ctx.fill();
  // Glint.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(x + 8, sy + 1, Math.min(24, w * 0.2), 2);

  if (milestone) {
    // Milestone floors get a bold accent stripe.
    ctx.fillStyle = th.accent;
    ctx.fillRect(x, sy + h * 0.5 - 1.5, w, 3);
  }
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | { tl: number; tr: number; br: number; bl: number },
): void {
  const rr = typeof r === 'number' ? { tl: r, tr: r, br: r, bl: r } : r;
  ctx.beginPath();
  ctx.moveTo(x + rr.tl, y);
  ctx.lineTo(x + w - rr.tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr.tr);
  ctx.lineTo(x + w, y + h - rr.br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr.br, y + h);
  ctx.lineTo(x + rr.bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr.bl);
  ctx.lineTo(x, y + rr.tl);
  ctx.quadraticCurveTo(x, y, x + rr.tl, y);
  ctx.closePath();
}
