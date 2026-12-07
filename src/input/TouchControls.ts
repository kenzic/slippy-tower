import type { Action, Input } from './Input';

interface Pad {
  el: HTMLElement;
  action: Action;
  /** Held buttons (move/jump) track pointers; tap buttons fire once. */
  hold: boolean;
}

const CSS = `
.st-touch { position: fixed; left: 0; right: 0; display: none; align-items: center; justify-content: space-between;
  padding: 0 max(14px, env(safe-area-inset-left)) env(safe-area-inset-bottom) max(14px, env(safe-area-inset-right));
  box-sizing: border-box; touch-action: none; z-index: 5; pointer-events: auto; }
.st-touch.on { display: flex; }
.st-touch.overlay { background: linear-gradient(to top, rgba(4,10,22,0.55), rgba(4,10,22,0)); }
.st-group { display: flex; gap: 12px; align-items: center; }
.st-btn { width: var(--st-size); height: var(--st-size); border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font: bold calc(var(--st-size) * 0.36) "Trebuchet MS", system-ui, sans-serif;
  color: #e8f6ff; background: rgba(40,80,130,0.55); border: 2px solid rgba(180,225,255,0.65);
  box-shadow: 0 4px 0 rgba(0,0,0,0.35); transition: transform 60ms, background 60ms; }
.st-btn.jump { width: calc(var(--st-size) * 1.35); height: calc(var(--st-size) * 1.35);
  background: rgba(255,170,60,0.55); border-color: rgba(255,220,160,0.8); font-size: calc(var(--st-size) * 0.3); }
.st-btn.small { width: calc(var(--st-size) * 0.55); height: calc(var(--st-size) * 0.55); font-size: calc(var(--st-size) * 0.22); }
.st-btn.down { transform: translateY(3px) scale(0.95); background: rgba(120,190,255,0.75); box-shadow: 0 1px 0 rgba(0,0,0,0.35); }
.st-btn.jump.down { background: rgba(255,200,90,0.85); }
`;

/**
 * On-screen controls for touch devices. A single container hit-tests every pointer
 * against the buttons, so a thumb can slide from ◀ to ▶ without lifting.
 */
export class TouchControls {
  readonly root: HTMLDivElement;
  private pads: Pad[] = [];
  private pointerPad = new Map<number, Pad>();
  /** Pointers still down that may slide onto a hold pad (survives crossing gaps between buttons). */
  private tracked = new Set<number>();
  active: boolean;
  onActivate: (() => void) | null = null;

  constructor(private input: Input) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    this.root = document.createElement('div');
    this.root.className = 'st-touch';
    const left = document.createElement('div');
    left.className = 'st-group';
    const mid = document.createElement('div');
    mid.className = 'st-group';
    const right = document.createElement('div');
    right.className = 'st-group';
    this.root.append(left, mid, right);

    this.addPad(left, '◀', 'left', true);
    this.addPad(left, '▶', 'right', true);
    this.addPad(mid, 'II', 'pause', false, 'small');
    const mute = this.addPad(mid, '♪', 'mute', false, 'small');
    mute.el.setAttribute('aria-label', 'Toggle sound');
    this.addPad(right, 'JUMP', 'jump', true, 'jump');
    document.body.appendChild(this.root);

    this.active = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    this.root.classList.toggle('on', this.active);

    this.root.addEventListener('pointerdown', (e) => this.onDown(e));
    this.root.addEventListener('pointermove', (e) => this.onMove(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.root.addEventListener(t, (e) => this.onUp(e));
    }
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());

    // Switch into touch mode the first time someone touches the screen.
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.active) {
        this.active = true;
        this.root.classList.add('on');
        this.onActivate?.();
      }
    });
  }

  private addPad(parent: HTMLElement, label: string, action: Action, hold: boolean, cls = ''): Pad {
    const el = document.createElement('div');
    el.className = `st-btn ${cls}`;
    el.textContent = label;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', action);
    parent.appendChild(el);
    const pad = { el, action, hold };
    this.pads.push(pad);
    return pad;
  }

  setMuted(muted: boolean): void {
    const pad = this.pads.find((p) => p.action === 'mute');
    if (pad) pad.el.style.opacity = muted ? '0.45' : '1';
  }

  /** Position the bar: below the canvas when there is room, else overlaid on its bottom edge. */
  layout(top: number, height: number, overlay: boolean, size: number): void {
    this.root.style.top = `${top}px`;
    this.root.style.height = `${height}px`;
    this.root.style.setProperty('--st-size', `${size}px`);
    this.root.classList.toggle('overlay', overlay);
  }

  private hit(x: number, y: number): Pad | null {
    for (const p of this.pads) {
      const r = p.el.getBoundingClientRect();
      const slop = p.hold ? 14 : 4;
      if (x >= r.left - slop && x <= r.right + slop && y >= r.top - slop && y <= r.bottom + slop) return p;
    }
    return null;
  }

  private setPad(id: number, pad: Pad | null): void {
    const prev = this.pointerPad.get(id) ?? null;
    if (prev === pad) return;
    if (prev) {
      this.pointerPad.delete(id);
      this.input.touchUp(id);
      if (![...this.pointerPad.values()].includes(prev)) prev.el.classList.remove('down');
    }
    if (pad) {
      if (pad.hold) {
        this.pointerPad.set(id, pad);
        this.input.touchDown(id, pad.action);
        pad.el.classList.add('down');
      } else {
        this.input.press(pad.action);
        pad.el.classList.add('down');
        setTimeout(() => pad.el.classList.remove('down'), 120);
      }
    }
  }

  private onDown(e: PointerEvent): void {
    e.preventDefault();
    this.root.setPointerCapture(e.pointerId);
    const pad = this.hit(e.clientX, e.clientY);
    if (pad) this.setPad(e.pointerId, pad);
    else this.input.press('confirm');
    // Fingers that land on a hold pad or in a gap keep sliding; taps on ‖ / ♪ do not.
    if (!pad || pad.hold) this.tracked.add(e.pointerId);
  }

  private onMove(e: PointerEvent): void {
    if (!this.tracked.has(e.pointerId)) return;
    const pad = this.hit(e.clientX, e.clientY);
    // Only slide between hold pads (◀ ▶ JUMP); ignore sliding onto tap buttons.
    this.setPad(e.pointerId, pad && pad.hold ? pad : null);
  }

  private onUp(e: PointerEvent): void {
    this.tracked.delete(e.pointerId);
    this.setPad(e.pointerId, null);
  }
}
