/** Tiny WebAudio synth: every sound is generated, no audio files. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  constructor(public muted = false) {}

  /** Must be called from a user gesture (browser autoplay policy). */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Silence all output (e.g. while the page is in the background). */
  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  /** Undo suspend(). Does nothing until a gesture has unlocked audio; any later gesture also resumes. */
  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private ready(): AudioContext | null {
    if (!this.ctx || !this.master || this.muted) return null;
    return this.ctx;
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType = 'square',
    vol = 0.2,
    delay = 0,
  ): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, cutoff: number, delay = 0): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  jump(power: number, spin: boolean): void {
    const f = 260 + (power - 12) * 22;
    this.tone(f, f * 1.9, 0.16, 'square', 0.12);
    if (spin) {
      this.tone(f * 2, f * 4, 0.3, 'triangle', 0.1, 0.03);
      this.noise(0.25, 0.06, 6000, 0.02);
    }
  }

  land(impact: number): void {
    const v = Math.min(0.35, 0.06 + impact / 60);
    this.noise(0.08 + impact / 200, v, 500 + impact * 40);
  }

  wall(): void {
    this.tone(220, 110, 0.07, 'square', 0.1);
  }

  comboTick(floors: number): void {
    const semis = Math.min(floors, 48) * 0.5;
    const f = 520 * Math.pow(2, semis / 12);
    this.tone(f, f * 1.01, 0.09, 'triangle', 0.12);
  }

  comboPayout(tier: number): void {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
    const notes = Math.min(scale.length, 3 + tier);
    for (let i = 0; i < notes; i++) {
      const f = 392 * Math.pow(2, scale[i]! / 12);
      this.tone(f, f, 0.14, i % 2 ? 'square' : 'triangle', 0.12, i * 0.06);
    }
  }

  speedUp(): void {
    for (let i = 0; i < 4; i++) this.tone(i % 2 ? 660 : 880, i % 2 ? 660 : 880, 0.11, 'square', 0.1, i * 0.13);
  }

  milestone(): void {
    [0, 4, 7, 12].forEach((s, i) => {
      const f = 523 * Math.pow(2, s / 12);
      this.tone(f, f, 0.22, 'triangle', 0.14, i * 0.09);
    });
  }

  gameOver(): void {
    this.tone(440, 90, 0.9, 'sawtooth', 0.12);
    this.tone(330, 70, 0.9, 'square', 0.06, 0.12);
    this.noise(0.5, 0.1, 900, 0.05);
  }

  menu(): void {
    this.tone(660, 990, 0.08, 'triangle', 0.12);
  }
}
