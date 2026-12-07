import { MAX_NAME_LEN } from '../storage/highScores';

const CSS = `
.st-name { position: fixed; display: none; flex-direction: column; align-items: center; gap: 10px; z-index: 10;
  transform: translate(-50%, -50%); padding: 18px 20px; border-radius: 14px; background: rgba(8,16,32,0.94);
  border: 2px solid rgba(160,220,255,0.6); font-family: "Trebuchet MS", system-ui, sans-serif; color: #cfe8ff; }
.st-name.on { display: flex; }
.st-name label { font-size: 15px; font-weight: bold; letter-spacing: 0.04em; }
.st-name input { width: 220px; font: bold 22px "Trebuchet MS", system-ui, sans-serif; text-align: center;
  padding: 8px 10px; border-radius: 10px; border: 2px solid #5fc9f0; background: #0e2240; color: #fff; outline: none;
  text-transform: uppercase; }
.st-name input:focus { border-color: #ffe066; }
.st-name button { font: bold 17px "Trebuchet MS", system-ui, sans-serif; padding: 8px 26px; border-radius: 10px;
  border: none; background: #ffb347; color: #1b1b1b; cursor: pointer; }
`;

/** DOM overlay for entering a high-score name (works with physical and on-screen keyboards). */
export class NameEntry {
  private root: HTMLFormElement;
  private field: HTMLInputElement;
  private submit: ((name: string) => void) | null = null;

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    this.root = document.createElement('form');
    this.root.className = 'st-name';
    this.root.innerHTML = `
      <label for="st-name-input">ENTER YOUR NAME</label>
      <input id="st-name-input" maxlength="${MAX_NAME_LEN}" autocomplete="nickname" autocapitalize="characters" spellcheck="false" />
      <button type="submit">SAVE</button>`;
    this.field = this.root.querySelector('input')!;
    this.root.addEventListener('submit', (e) => {
      e.preventDefault();
      this.finish();
    });
    // Keep game key handlers from seeing typing.
    this.root.addEventListener('keydown', (e) => e.stopPropagation());
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.submit !== null;
  }

  open(defaultName: string, submit: (name: string) => void): void {
    this.submit = submit;
    this.field.value = defaultName;
    this.root.classList.add('on');
    setTimeout(() => {
      this.field.focus();
      this.field.select();
    }, 50);
  }

  /** Centre the dialog over the canvas region. */
  position(cx: number, cy: number): void {
    this.root.style.left = `${cx}px`;
    this.root.style.top = `${cy}px`;
  }

  private finish(): void {
    const fn = this.submit;
    if (!fn) return;
    this.submit = null;
    this.root.classList.remove('on');
    this.field.blur();
    fn(this.field.value.toUpperCase());
  }
}
