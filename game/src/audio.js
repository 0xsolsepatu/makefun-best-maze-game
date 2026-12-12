// Procedural sound: every tone is synthesised, no audio files ship with the game.
export class LanternAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  wake() {
    if (this.context || this.muted) return;
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return;
    this.context = new Factory();
    this.master = this.context.createGain();
    this.master.gain.value = 0.16;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.16;
    return this.muted;
  }

  tone(frequency, seconds, type = "sine", slideTo = null, delay = 0, volume = 1) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.03);
  }

  step() { this.tone(150 + Math.random() * 40, 0.07, "triangle", 90, 0, 0.18); }
  bump() { this.tone(84, 0.12, "square", 55, 0, 0.25); }
  shard(count) {
    const base = 523.25 * Math.pow(2, count / 6);
    this.tone(base, 0.35, "sine");
    this.tone(base * 1.5, 0.45, "sine", null, 0.07, 0.7);
    this.tone(base * 2, 0.55, "triangle", null, 0.14, 0.5);
  }
  gateOpen() {
    [392, 523.25, 659.25, 783.99].forEach((note, i) => this.tone(note, 0.7, "triangle", null, i * 0.11, 0.8));
  }
  flare() { this.tone(240, 0.5, "sawtooth", 1250, 0, 0.22); }
  caught() { this.tone(330, 0.45, "square", 110, 0, 0.4); }
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((note, i) =>
      this.tone(note, 0.9, "triangle", null, i * 0.13, 0.85));
  }
}
