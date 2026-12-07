const AUTHOR_URL = 'https://card.christophermckenzie.com/';
const REPO_URL = 'https://github.com/kenzic/slippy-tower';

const CSS = `
.st-about { position: fixed; display: none; transform: translate(-50%, -50%); z-index: 4; white-space: nowrap;
  font: calc(var(--st-scale, 1) * 13px) "Trebuchet MS", system-ui, sans-serif; color: #9fb6d4;
  text-shadow: 0 1px 2px rgba(0,0,0,0.8); -webkit-user-select: none; user-select: none; }
.st-about.on { display: block; }
.st-about a { color: #cfe8ff; text-decoration: none; border-bottom: 1px solid rgba(207,232,255,0.4); }
.st-about a:hover, .st-about a:focus-visible { color: #ffe066; border-bottom-color: #ffe066; outline: none; }
`;

/** Credit line shown on the title screen. Real links, so it lives in the DOM rather than on the canvas. */
export class About {
  private root: HTMLDivElement;

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    this.root = document.createElement('div');
    this.root.className = 'st-about';
    this.root.innerHTML =
      `Built by <a href="${AUTHOR_URL}" target="_blank" rel="noopener">Chris McKenzie</a>` +
      ` · Source on <a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a>`;
    // Let Enter follow a focused link instead of starting a game; clicks never reach the canvas.
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') e.stopPropagation();
    });
    document.body.appendChild(this.root);
  }

  setVisible(on: boolean): void {
    if (this.root.classList.contains('on') !== on) this.root.classList.toggle('on', on);
  }

  /** Centre the line at (cx, cy) in page pixels; `scale` matches the canvas's CSS scale. */
  position(cx: number, cy: number, scale: number): void {
    this.root.style.left = `${cx}px`;
    this.root.style.top = `${cy}px`;
    this.root.style.setProperty('--st-scale', String(scale));
  }
}
