// Tiny WebAudio chimes, synthesized live — no audio files to load.
// The context only starts after the player's first key press or click.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  tone(freq, at, length, type = "sine", gain = 0.16) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + length + 0.05);
  }

  step(inWater) {
    this.tone(inWater ? 190 : 320, 0, 0.07, "triangle", 0.035);
  }

  bump() {
    this.tone(120, 0, 0.09, "square", 0.045);
  }

  lanternLit(count) {
    const base = 523 * Math.pow(1.122, count - 1);
    this.tone(base, 0, 0.35, "sine", 0.18);
    this.tone(base * 1.5, 0.09, 0.4, "sine", 0.14);
    this.tone(base * 2, 0.18, 0.5, "sine", 0.1);
  }

  flask() {
    this.tone(740, 0, 0.16, "triangle", 0.13);
    this.tone(988, 0.1, 0.24, "triangle", 0.13);
  }

  gateOpen() {
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, i * 0.13, 0.55, "triangle", 0.16));
  }

  lockedRattle() {
    this.tone(180, 0, 0.12, "square", 0.07);
    this.tone(150, 0.13, 0.16, "square", 0.07);
  }

  win() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, i * 0.14, 0.6, "triangle", 0.16));
  }

  drowned() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, i * 0.22, 0.7, "sine", 0.15));
  }
}
