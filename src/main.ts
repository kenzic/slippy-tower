import { Sfx } from './audio/Sfx';
import { MAX_STEPS_PER_FRAME, STEP_HZ, VIEW_H, VIEW_W } from './config';
import { Game } from './game/Game';
import { Input } from './input/Input';
import { TouchControls } from './input/TouchControls';
import { PAUSE_HOME_BUTTON } from './render/hud';
import { Renderer } from './render/Renderer';
import { HighScores } from './storage/highScores';
import { About } from './ui/About';
import { NameEntry } from './ui/NameEntry';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;

const params = new URLSearchParams(location.search);
const debug = params.has('debug');
const seedParam = params.get('seed');
const seed = seedParam !== null && seedParam !== '' && Number.isFinite(Number(seedParam)) ? Number(seedParam) >>> 0 : undefined;

const scores = new HighScores();
const sfx = new Sfx(scores.muted);
const input = new Input();
input.onGesture = () => sfx.unlock();
const touch = new TouchControls(input);
const nameEntry = new NameEntry();
const about = new About();
const game = new Game(input, sfx, scores, { requestName: (d, submit) => nameEntry.open(d, submit) }, { seed, debug });
const renderer = new Renderer(ctx, () => touch.active);

// --- Layout -------------------------------------------------------------------

function layout(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const ctrlH = touch.active ? Math.round(Math.min(170, Math.max(110, vh * 0.17))) : 0;
  let scale = Math.min(vw / VIEW_W, vh / VIEW_H);
  let overlay = false;
  if (touch.active) {
    const withBar = Math.min(vw / VIEW_W, (vh - ctrlH) / VIEW_H);
    // Prefer controls below the game unless that would shrink it too much.
    if (withBar >= scale * 0.82) scale = withBar;
    else overlay = true;
  }
  const cssW = Math.floor(VIEW_W * scale);
  const cssH = Math.floor(VIEW_H * scale);
  const left = Math.floor((vw - cssW) / 2);
  const top = touch.active && !overlay ? Math.floor(Math.max(0, (vh - ctrlH - cssH) / 2)) : Math.floor((vh - cssH) / 2);

  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.style.left = `${left}px`;
  canvas.style.top = `${top}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);

  if (touch.active) {
    const btn = Math.round(Math.min(84, Math.max(56, ctrlH * 0.5)));
    if (overlay) touch.layout(top + cssH - ctrlH, ctrlH, true, btn);
    else touch.layout(top + cssH, vh - (top + cssH), false, btn);
  }
  nameEntry.position(left + cssW / 2, top + cssH * 0.52);
  // Credit sits under the score panel, or at the top when touch controls cover the bottom.
  about.position(left + cssW / 2, top + (overlay ? 24 : VIEW_H - 25) * scale, scale);
}

touch.onActivate = layout;
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);
layout();

// --- Focus / visibility -----------------------------------------------------

function onHomeButton(e: PointerEvent): boolean {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * VIEW_W;
  const y = ((e.clientY - r.top) / r.height) * VIEW_H;
  const b = PAUSE_HOME_BUTTON;
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.focus();
  if (game.state === 'paused' && onHomeButton(e)) input.press('home');
  else if (game.state !== 'playing' && !nameEntry.isOpen) input.press('confirm');
  else sfx.unlock();
});

// iOS Safari ignores user-scalable=no, and touch-action: none alone doesn't stop it zooming
// (and getting stuck zoomed) when one thumb holds ◀/▶ while the other taps JUMP. Cancelling
// the raw touch events does; the game and the on-screen controls run on pointer events, which
// still arrive. Only for touches on the canvas or the controls, so the credit links and the
// name-entry field still take taps.
const ownsTouch = (t: EventTarget | null): boolean => t === canvas || (t instanceof Node && touch.root.contains(t));
for (const type of ['touchstart', 'touchmove', 'touchend'] as const) {
  document.addEventListener(
    type,
    (e) => {
      if (e.cancelable && ownsTouch(e.target)) e.preventDefault();
    },
    { passive: false },
  );
}
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

// Whenever the page loses focus (another tab, another app, devtools), pause the run and
// silence audio. Sound comes back with focus; the run stays paused until the player resumes it.
function suspend(): void {
  game.pause();
  sfx.suspend();
}
function wake(): void {
  if (!document.hidden && document.hasFocus()) sfx.resume();
}
document.addEventListener('visibilitychange', () => (document.hidden ? suspend() : wake()));
window.addEventListener('blur', suspend);
window.addEventListener('focus', wake);

// --- Main loop: fixed 60 Hz simulation, interpolated rendering ---------------

const STEP_MS = 1000 / STEP_HZ;
let acc = 0;
let last = performance.now();
let lastMuted: boolean | null = null;

function frame(now: number): void {
  acc += Math.min(250, now - last);
  last = now;
  let steps = 0;
  while (acc >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
    game.step();
    input.endStep();
    acc -= STEP_MS;
    steps++;
  }
  if (steps === MAX_STEPS_PER_FRAME) acc = 0;
  renderer.render(game, acc / STEP_MS);

  about.setVisible(game.state === 'title');

  if (lastMuted !== sfx.muted) {
    lastMuted = sfx.muted;
    touch.setMuted(sfx.muted);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Expose for console debugging and automated playtests.
if (debug) (window as unknown as { game: Game }).game = game;
