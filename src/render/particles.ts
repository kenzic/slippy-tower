export type ParticleKind = 'puff' | 'spark' | 'star' | 'flake';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: ParticleKind;
  gravity: number;
  rot: number;
  vrot: number;
}

const MAX_PARTICLES = 400;

/** World-space particles (y up). */
export class Particles {
  private list: Particle[] = [];

  clear(): void {
    this.list.length = 0;
  }

  emit(
    x: number,
    y: number,
    count: number,
    opts: {
      color: string;
      kind?: ParticleKind;
      speed?: number;
      spread?: number;
      angle?: number;
      life?: number;
      size?: number;
      gravity?: number;
    },
  ): void {
    const { color, kind = 'puff', speed = 2, spread = Math.PI * 2, angle = Math.PI / 2, life = 30, size = 3, gravity = 0 } =
      opts;
    for (let i = 0; i < count; i++) {
      if (this.list.length >= MAX_PARTICLES) this.list.shift();
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      const l = life * (0.6 + Math.random() * 0.6);
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: l,
        max: l,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        kind,
        gravity,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.3,
      });
    }
  }

  update(): void {
    let w = 0;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i]!;
      p.life -= 1;
      if (p.life <= 0) continue;
      p.vy -= p.gravity;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      this.list[w++] = p;
    }
    this.list.length = w;
  }

  /** `toScreenY` converts world y to canvas y. */
  draw(ctx: CanvasRenderingContext2D, toScreenY: (y: number) => number): void {
    for (const p of this.list) {
      const t = p.life / p.max;
      const sy = toScreenY(p.y);
      ctx.globalAlpha = Math.min(1, t * 1.5);
      ctx.fillStyle = p.color;
      const r = p.size * (p.kind === 'puff' ? 0.6 + (1 - t) * 0.8 : t);
      if (p.kind === 'star') {
        drawStar(ctx, p.x, sy, r * 1.6, p.rot);
      } else if (p.kind === 'spark') {
        ctx.fillRect(p.x - r / 2, sy - r / 2, r, r);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0, points = 5): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
