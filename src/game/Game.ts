import type { Sfx } from '../audio/Sfx';
import { FLOOR_SPACING, GEN, STEP_HZ, VIEW_W } from '../config';
import type { Input } from '../input/Input';
import { Particles } from '../render/particles';
import { themeForFloor } from '../render/themes';
import type { HighScores, ScoreEntry } from '../storage/highScores';
import { Camera } from './Camera';
import { Combo, type ComboResult, totalScore } from './Combo';
import { Player, type PlayerEvent } from './Player';
import { Tower } from './Tower';

export type GameState = 'title' | 'playing' | 'paused' | 'dying' | 'gameover';

export interface Callout {
  text: string;
  sub: string;
  tier: number;
  life: number;
  max: number;
}

export interface Banner {
  text: string;
  life: number;
  max: number;
  color: string;
}

export interface RunResult {
  score: number;
  floor: number;
  bestCombo: number;
  seconds: number;
  qualifies: boolean;
  /** Rank in the stored table after name entry; -1 until then, or if it could not be stored. */
  rank: number;
  /** True while the name-entry form is open; restart input is ignored until it closes. */
  awaitingName: boolean;
}

export interface GameUi {
  /** Ask for a name; call `submit` with the entered value. */
  requestName(defaultName: string, submit: (name: string) => void): void;
}

const DYING_FRAMES = 70;

export class Game {
  state: GameState = 'title';
  readonly player = new Player();
  readonly camera = new Camera();
  readonly combo = new Combo();
  readonly particles = new Particles();
  tower: Tower;
  seed: number;
  highestFloor = 0;
  frame = 0;
  /** Frames spent in the playing state this run. */
  runFrames = 0;
  callouts: Callout[] = [];
  banners: Banner[] = [];
  /** 0..1 flash on the HUD clock after a speed-up. */
  clockFlash = 0;
  /** 0..1 pulse on the combo meter after an extension. */
  comboPulse = 0;
  dyingTimer = 0;
  result: RunResult | null = null;
  tableCache: ScoreEntry[] = [];
  debug: boolean;
  /** Set when the debug warp was used this run; such runs are not saved to the high-score table. */
  warped = false;
  /** True when ?seed= pinned the tower layout; otherwise every run gets a fresh seed. */
  private fixedSeed: boolean;

  constructor(
    private input: Input,
    private sfx: Sfx,
    private scores: HighScores,
    private ui: GameUi,
    opts: { seed?: number; debug?: boolean } = {},
  ) {
    this.fixedSeed = opts.seed !== undefined;
    this.seed = opts.seed ?? randomSeed();
    this.debug = opts.debug ?? false;
    this.tower = new Tower(this.seed);
    this.resetWorld();
    this.tableCache = this.scores.load();
  }

  get score(): number {
    return totalScore(this.highestFloor, this.combo.bonus);
  }

  private resetWorld(): void {
    if (!this.fixedSeed) this.seed = randomSeed();
    this.tower = new Tower(this.seed);
    this.player.reset(VIEW_W / 2, 0);
    this.camera.reset();
    this.combo.reset(0);
    this.particles.clear();
    this.highestFloor = 0;
    this.runFrames = 0;
    this.callouts = [];
    this.banners = [];
    this.clockFlash = 0;
    this.comboPulse = 0;
    this.dyingTimer = 0;
    this.result = null;
    this.warped = false;
  }

  startRun(): void {
    this.resetWorld();
    this.state = 'playing';
    this.sfx.menu();
  }

  /** Abandon the run (or leave the results) and go back to the title screen. */
  private toTitle(): void {
    this.resetWorld();
    this.state = 'title';
    this.sfx.menu();
  }

  pause(): void {
    if (this.state === 'playing') this.state = 'paused';
  }

  /** One fixed simulation step (1/60 s). */
  step(): void {
    this.frame++;
    const input = this.input;

    if (input.wasPressed('mute')) {
      this.sfx.setMuted(!this.sfx.muted);
      this.scores.muted = this.sfx.muted;
    }

    switch (this.state) {
      case 'title':
        if (input.wasPressed('jump') || input.wasPressed('confirm')) this.startRun();
        this.particles.update();
        break;
      case 'playing':
        if (input.wasPressed('pause')) {
          this.state = 'paused';
          break;
        }
        this.stepPlaying();
        break;
      case 'paused':
        if (input.wasPressed('home')) this.toTitle();
        else if (input.wasPressed('pause') || input.wasPressed('confirm') || input.wasPressed('jump')) {
          this.state = 'playing';
        }
        break;
      case 'dying':
        this.stepEffects();
        if (--this.dyingTimer <= 0) this.finishRun();
        break;
      case 'gameover':
        this.stepEffects();
        // Wait for name entry to finish before accepting restart input.
        if (!this.result || !this.result.awaitingName) {
          if (input.wasPressed('jump') || input.wasPressed('confirm')) this.startRun();
          else if (input.wasPressed('pause') || input.wasPressed('home')) this.toTitle();
        }
        break;
    }
  }

  private stepPlaying(): void {
    this.runFrames++;
    const events: PlayerEvent[] = [];
    this.player.update(this.input.controls(), this.tower, events);
    for (const e of events) this.handlePlayerEvent(e);

    const timedOut = this.combo.tick();
    if (timedOut) this.onComboEnd(timedOut);

    const cam = this.camera.update(this.player.y, this.highestFloor);
    if (cam.speedUp) {
      this.banners.push({ text: 'SPEED UP!', life: 100, max: 100, color: '#ff5d73' });
      this.clockFlash = 1;
      this.sfx.speedUp();
    }

    // Speed sparkles when running flat-out.
    const p = this.player;
    if (p.grounded && p.speedRatio > 0.85 && this.frame % 2 === 0) {
      this.particles.emit(p.x - Math.sign(p.vx) * 10, p.y + 3, 1, {
        color: themeForFloor(p.floorIndex).particle,
        kind: 'spark',
        speed: 1.5,
        angle: p.vx > 0 ? Math.PI * 0.85 : Math.PI * 0.15,
        spread: 0.8,
        life: 22,
        size: 3,
      });
    }

    this.stepEffects();

    if (this.camera.isBelowView(p.y)) this.die();

    this.tower.prune(Math.floor(this.camera.y / FLOOR_SPACING) - 4);

    if (this.debug && this.input.wasPressed('confirm')) this.debugWarp(25);
  }

  private stepEffects(): void {
    this.particles.update();
    for (const c of this.callouts) c.life--;
    this.callouts = this.callouts.filter((c) => c.life > 0);
    for (const b of this.banners) b.life--;
    this.banners = this.banners.filter((b) => b.life > 0);
    this.clockFlash = Math.max(0, this.clockFlash - 0.02);
    this.comboPulse = Math.max(0, this.comboPulse - 0.08);
  }

  private handlePlayerEvent(e: PlayerEvent): void {
    const p = this.player;
    const theme = themeForFloor(p.floorIndex);
    switch (e.type) {
      case 'jump':
        this.sfx.jump(e.power, e.spin);
        this.particles.emit(p.x, p.y, 6, { color: theme.particle, speed: 1.6, angle: -Math.PI / 2, spread: 2.4, life: 18 });
        break;
      case 'wall':
        if (!e.grounded) this.sfx.wall();
        this.particles.emit(p.x + (p.vx > 0 ? -15 : 15), p.y + 22, 6, {
          color: '#ffffff',
          kind: 'spark',
          speed: 2.5,
          angle: p.vx > 0 ? 0 : Math.PI,
          spread: 1.6,
          life: 16,
          size: 2.5,
        });
        break;
      case 'land': {
        this.sfx.land(e.impact);
        this.particles.emit(p.x, p.y, 4 + Math.floor(e.impact / 3), {
          color: themeForFloor(e.floor).particle,
          speed: 1 + e.impact / 8,
          angle: Math.PI / 2,
          spread: Math.PI * 0.9,
          life: 22,
          size: 3.5,
          gravity: 0.05,
        });
        if (e.floor > this.highestFloor) {
          const crossed = Math.floor(e.floor / GEN.themeEvery) > Math.floor(this.highestFloor / GEN.themeEvery);
          this.highestFloor = e.floor;
          if (crossed) {
            const t = themeForFloor(e.floor);
            this.banners.push({
              text: `FLOOR ${Math.floor(e.floor / GEN.themeEvery) * GEN.themeEvery} · ${t.name.toUpperCase()}`,
              life: 150,
              max: 150,
              color: t.accent,
            });
            this.sfx.milestone();
          }
        }
        const jumpsBefore = this.combo.jumps;
        const ended = this.combo.onLand(e.floor);
        if (ended) this.onComboEnd(ended);
        if (this.combo.jumps > jumpsBefore) {
          this.sfx.comboTick(this.combo.floors);
          this.comboPulse = 1;
        }
        break;
      }
    }
  }

  private onComboEnd(r: ComboResult): void {
    if (!r.valid || !r.callout) return;
    this.callouts.push({
      text: r.callout,
      sub: `${r.floors} FLOORS · +${r.points}`,
      tier: r.tier,
      life: 110,
      max: 110,
    });
    this.sfx.comboPayout(r.tier);
    const p = this.player;
    this.particles.emit(p.x, p.y + 22, 10 + r.tier * 4, {
      color: themeForFloor(p.floorIndex).accent,
      kind: 'star',
      speed: 3 + r.tier * 0.4,
      life: 40,
      size: 4,
      gravity: 0.05,
    });
  }

  private die(): void {
    const pending = this.combo.end();
    if (pending) this.onComboEnd(pending);
    this.state = 'dying';
    this.dyingTimer = DYING_FRAMES;
    this.sfx.gameOver();
  }

  private finishRun(): void {
    const score = this.score;
    const qualifies = !this.warped && this.scores.qualifies(score, this.highestFloor);
    this.result = {
      score,
      floor: this.highestFloor,
      bestCombo: this.combo.best,
      seconds: Math.round(this.runFrames / STEP_HZ),
      qualifies,
      rank: -1,
      awaitingName: qualifies,
    };
    this.state = 'gameover';
    this.tableCache = this.scores.load();
    if (qualifies) {
      const result = this.result;
      this.ui.requestName(this.scores.lastName, (name) => {
        this.scores.lastName = name;
        result.rank = this.scores.add({
          name,
          score: result.score,
          floor: result.floor,
          bestCombo: result.bestCombo,
          date: Date.now(),
        });
        result.awaitingName = false;
        this.tableCache = this.scores.load();
        // Swallow the Enter/tap that submitted the form so it does not restart instantly.
        this.input.endStep();
      });
    }
  }

  /** Debug only: teleport up `n` floors onto that floor's platform. */
  private debugWarp(n: number): void {
    this.warped = true;
    const target = this.player.floorIndex + n;
    const f = this.tower.getFloor(target);
    const p = this.player;
    p.reset(f.x + f.w / 2, f.y);
    p.floorIndex = target;
    this.camera.y = f.y - 200;
    this.camera.prevY = this.camera.y;
    this.combo.lastFloor = target;
    this.highestFloor = Math.max(this.highestFloor, target);
  }
}

function randomSeed(): number {
  return (Math.random() * 2 ** 32) >>> 0;
}
