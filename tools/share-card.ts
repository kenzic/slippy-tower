// Draws the social share card and app icons with the game's own art.
// Open /tools/share-card.html on the dev server to preview; `npm run share-assets`
// renders them headlessly (?save) and writes the PNGs into public/.
import { drawPenguin, type PenguinView } from '../src/render/penguin';
import { drawStar } from '../src/render/particles';
import { drawPlatform, roundRect } from '../src/render/Renderer';
import { THEMES, type Theme } from '../src/render/themes';
import { mulberry32 } from '../src/util/rng';

export interface ShareAsset {
  name: string;
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const FONT = '"Trebuchet MS", "Avenir Next", system-ui, sans-serif';
const SNOW = THEMES[0]!;
const GLACIER = THEMES[1]!;

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string | CanvasGradient,
  opts: { stroke?: string; strokeW?: number; align?: CanvasTextAlign } = {},
): void {
  const { stroke = '#0b2340', strokeW = size / 7, align = 'center' } = opts;
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (strokeW > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

/** Sky, parallax-style brickwork, side pillars and drifting snow, as in the game. */
function backdrop(ctx: CanvasRenderingContext2D, w: number, h: number, th: Theme, pillar: number, brick: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, th.skyTop);
  sky.addColorStop(1, th.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = th.brick;
  ctx.fillRect(pillar, 0, w - pillar * 2, h);
  ctx.fillStyle = th.brickLine;
  const bw = brick * 2;
  for (let r = 0, y = h - brick; y > -brick; r++, y -= brick) {
    ctx.fillRect(pillar, y, w - pillar * 2, Math.max(1, brick / 13));
    for (let x = pillar + (r % 2 ? bw / 2 : 0); x < w - pillar; x += bw) ctx.fillRect(x, y, Math.max(1, brick / 13), brick);
  }
  ctx.restore();

  const vg = ctx.createLinearGradient(pillar, 0, w - pillar, 0);
  vg.addColorStop(0, 'rgba(0,0,0,0.35)');
  vg.addColorStop(0.1, 'rgba(0,0,0,0)');
  vg.addColorStop(0.9, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(pillar, 0, w - pillar * 2, h);

  const rnd = mulberry32(99);
  ctx.fillStyle = th.particle;
  const flakes = Math.round((w * h) / 9000);
  for (let i = 0; i < flakes; i++) {
    const s = 0.3 + rnd() * 0.7;
    ctx.globalAlpha = 0.2 + s * 0.45;
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, (1 + s * 2) * (brick / 26), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (pillar > 0) {
    const block = brick * 1.55;
    for (const x0 of [0, w - pillar]) {
      ctx.fillStyle = th.pillar;
      ctx.fillRect(x0, 0, pillar, h);
      for (let y = h - block, r = 0; y > -block; y -= block, r++) {
        ctx.fillStyle = th.pillarShade;
        ctx.fillRect(x0, y + block - 3, pillar, 3);
        ctx.fillStyle = th.pillarLight;
        ctx.fillRect(x0, y, pillar, 2);
        if (r % 2 === 0) {
          ctx.fillStyle = th.pillarShade;
          ctx.fillRect(x0 + pillar / 2, y, 2, block);
        }
      }
      ctx.fillStyle = th.pillarShade;
      ctx.fillRect(x0 === 0 ? pillar - 5 : x0, 0, 5, h);
    }
  }
}

function penguin(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, view: Partial<PenguinView>): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawPenguin(
    ctx,
    0,
    0,
    {
      facing: 1,
      pose: 'idle',
      runPhase: 0,
      squash: 0,
      angle: 0,
      vx: 0,
      vy: 0,
      teeterSide: 0,
      speedRatio: 0.3,
      ...view,
    },
    // A frame where the idle blink is not showing.
    40,
  );
  ctx.restore();
}

function floorSign(ctx: CanvasRenderingContext2D, cx: number, top: number, label: string, th: Theme): void {
  ctx.font = `bold 15px ${FONT}`;
  const w = Math.max(36, ctx.measureText(label).width + 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + 6, top - 10);
  ctx.lineTo(cx - w / 2 + 6, top);
  ctx.moveTo(cx + w / 2 - 6, top - 10);
  ctx.lineTo(cx + w / 2 - 6, top);
  ctx.stroke();
  ctx.fillStyle = 'rgba(10,20,40,0.85)';
  roundRect(ctx, cx - w / 2, top, w, 22, 6);
  ctx.fill();
  ctx.strokeStyle = th.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, cx, top + 12, 15, th.accent, { strokeW: 0 });
}

/** 1200x630 Open Graph / Twitter card. */
function drawCard(ctx: CanvasRenderingContext2D): void {
  const W = 1200;
  const H = 630;
  backdrop(ctx, W, H, SNOW, 30, 34);

  // --- Tower scene (right), drawn in game units scaled up -------------------------
  const S = 2.2;
  ctx.save();
  const rnd = mulberry32(7);
  /** Platform placed in card pixels, drawn at game scale S so thickness and icicles match the game. */
  const plat = (x: number, y: number, w: number, th: Theme, milestone = false): void => {
    ctx.translate(x, y);
    ctx.scale(S, S);
    drawPlatform(ctx, 0, 0, w / S, th, rnd, milestone);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  plat(660, 560, 250, SNOW); // launch platform
  plat(684, 318, 176, SNOW); // passed on the way up
  plat(958, 450, 204, SNOW, true); // floor 100
  ctx.save();
  ctx.translate(1060, 450);
  ctx.scale(S, S);
  floorSign(ctx, 0, 26, '100', SNOW);
  ctx.restore();
  plat(1016, 232, 150, GLACIER); // landing spot in the next theme

  // Sparkle trail along the jump arc from the launch platform to the hero.
  ctx.fillStyle = SNOW.accent;
  for (let i = 0; i < 10; i++) {
    const t = i / 10;
    const x = 742 + t * 150;
    const y = 540 - Math.sin(t * Math.PI * 0.55) * 270;
    ctx.globalAlpha = 0.2 + t * 0.7;
    drawStar(ctx, x, y, 4 + t * 8, i * 0.7);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  penguin(ctx, 935, 372, 3.6, { pose: 'spin', angle: 0.5, vx: 10, vy: 12, speedRatio: 1 });

  // Combo callout over the scene.
  ctx.save();
  ctx.translate(912, 78);
  ctx.rotate(-0.07);
  const call = ctx.createLinearGradient(-150, 0, 150, 0);
  call.addColorStop(0, '#ff9ad5');
  call.addColorStop(0.5, '#ffe066');
  call.addColorStop(1, '#7dffb2');
  text(ctx, 'AVALANCHE!', 0, 0, 58, call, { strokeW: 11 });
  text(ctx, '35 FLOORS · +1,225', 0, 52, 24, '#ffffff', { strokeW: 6 });
  ctx.restore();

  // --- Title block (left) ----------------------------------------------------------
  const ice = ctx.createLinearGradient(0, 110, 0, 340);
  ice.addColorStop(0, '#ffffff');
  ice.addColorStop(0.5, '#bfefff');
  ice.addColorStop(1, '#5fc9f0');
  ctx.save();
  ctx.translate(340, 168);
  ctx.rotate(-0.045);
  text(ctx, 'SLIPPY', 0, 0, 138, ice, { strokeW: 20 });
  ctx.restore();
  ctx.save();
  ctx.translate(340, 300);
  ctx.rotate(0.03);
  text(ctx, 'TOWER', 0, 0, 138, ice, { strokeW: 20 });
  ctx.restore();

  text(ctx, "Run fast. Jump high. Don't look down.", 340, 404, 31, '#e3f4ff', { strokeW: 7 });

  // Call to action pill.
  const label = 'PLAY FREE IN YOUR BROWSER';
  ctx.font = `bold 26px ${FONT}`;
  const pw = ctx.measureText(label).width + 64;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, 340 - pw / 2, 466, pw, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, 340 - pw / 2, 460, pw, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#ffd08a';
  roundRect(ctx, 340 - pw / 2 + 10, 465, pw - 20, 14, 7);
  ctx.fill();
  text(ctx, label, 340, 492, 26, '#2a1600', { strokeW: 0 });
  text(ctx, 'Keyboard or touch · No install', 340, 562, 20, '#cfe8ff', { strokeW: 5 });
}

/** Square app icon: the penguin standing on a platform. */
function drawIcon(size: number): (ctx: CanvasRenderingContext2D) => void {
  return (ctx) => {
    const k = size / 180;
    ctx.save();
    ctx.scale(k, k);
    backdrop(ctx, 180, 180, SNOW, 0, 20);
    drawPlatform(ctx, 22, 150, 136, SNOW, mulberry32(3));
    penguin(ctx, 90, 150, 2.95, { pose: 'idle' });
    ctx.restore();
  };
}

/** Tiny favicon: the penguin's face fills the frame so it reads at 16-32 px. */
function drawFavicon(size: number): (ctx: CanvasRenderingContext2D) => void {
  return (ctx) => {
    const k = size / 32;
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = SNOW.skyTop;
    roundRect(ctx, 0, 0, 32, 32, 7);
    ctx.fill();
    roundRect(ctx, 0, 0, 32, 32, 7);
    ctx.clip();
    penguin(ctx, 9, 44, 1, { pose: 'idle' });
    ctx.restore();
  };
}

export const ASSETS: ShareAsset[] = [
  { name: 'og-image.png', width: 1200, height: 630, draw: drawCard },
  { name: 'apple-touch-icon.png', width: 180, height: 180, draw: drawIcon(180) },
  { name: 'favicon-32.png', width: 32, height: 32, draw: drawFavicon(32) },
];

function render(a: ShareAsset): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = a.width;
  c.height = a.height;
  a.draw(c.getContext('2d')!);
  return c;
}

async function main(): Promise<void> {
  const save = new URLSearchParams(location.search).has('save');
  const status = document.getElementById('status')!;
  for (const a of ASSETS) {
    const canvas = render(a);
    if (save) {
      const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'));
      const res = await fetch(`/__share-assets?name=${encodeURIComponent(a.name)}`, { method: 'POST', body: blob });
      if (!res.ok) throw new Error(`saving ${a.name} failed: ${res.status}`);
    } else {
      const fig = document.createElement('figure');
      const cap = document.createElement('figcaption');
      cap.textContent = `${a.name} · ${a.width}×${a.height}`;
      fig.append(canvas, cap);
      document.body.append(fig);
    }
  }
  status.textContent = save ? 'saved' : '';
  document.title = save ? 'share-assets:done' : document.title;
}

main().catch((e: unknown) => {
  document.title = 'share-assets:error';
  document.getElementById('status')!.textContent = String(e);
  console.error(e);
});
