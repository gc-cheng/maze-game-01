// Procedural sound for The Cartographer's Descent — no audio files, every
// noise is synthesised with WebAudio: quill-scratch footsteps on parchment,
// brass key chimes, gate creaks, ink-trap splats and a small win fanfare.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Browsers only allow audio after a gesture; call from any input handler. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.2, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.12, gain = 0.15, freq = 1200, q = 0.8, delay = 0, type = 'bandpass' }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  step() {
    // A dry quill scratch, pitch wandering a little so a long corridor
    // does not sound like a metronome.
    this.noise({ dur: 0.05, gain: 0.05, freq: 2400 + Math.random() * 900, q: 2.2 });
  }

  bump() {
    this.tone({ freq: 110, end: 70, type: 'triangle', dur: 0.09, gain: 0.12 });
    this.noise({ dur: 0.05, gain: 0.04, freq: 500, q: 1 });
  }

  key() {
    // Two bright brass notes, a fifth apart.
    this.tone({ freq: 1318, type: 'triangle', dur: 0.22, gain: 0.16 });
    this.tone({ freq: 1975, type: 'triangle', dur: 0.3, gain: 0.14, delay: 0.07 });
    this.noise({ dur: 0.08, gain: 0.03, freq: 5200, q: 3 });
  }

  gate() {
    // Iron complaining, then the clunk of the bar lifting.
    this.tone({ freq: 196, end: 147, type: 'sawtooth', dur: 0.42, gain: 0.05 });
    this.noise({ dur: 0.4, gain: 0.05, freq: 900, q: 6 });
    this.tone({ freq: 82, end: 55, type: 'sine', dur: 0.25, gain: 0.22, delay: 0.34 });
  }

  locked() {
    this.tone({ freq: 220, type: 'square', dur: 0.07, gain: 0.05 });
    this.tone({ freq: 185, type: 'square', dur: 0.1, gain: 0.05, delay: 0.08 });
  }

  trap() {
    // Ink pot upended: a wet splat and a low thud.
    this.noise({ dur: 0.22, gain: 0.2, freq: 700, q: 0.6, type: 'lowpass' });
    this.tone({ freq: 140, end: 60, type: 'sine', dur: 0.28, gain: 0.22 });
  }

  relic() {
    // A small glassy arpeggio — the surveyor's mark is found.
    [1046, 1318, 1568, 2093].forEach((f, i) =>
      this.tone({ freq: f, type: 'sine', dur: 0.32, gain: 0.1, delay: i * 0.06 }));
  }

  chart() {
    // A soft page-turn when a new stretch of map is inked in.
    this.noise({ dur: 0.16, gain: 0.035, freq: 1600, q: 0.7 });
  }

  win() {
    const notes = [523, 659, 784, 1046, 784, 1046, 1318];
    notes.forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.42, gain: 0.15, delay: i * 0.13 }));
    this.noise({ dur: 0.7, gain: 0.02, freq: 6000, q: 0.5, delay: 0.2 });
  }

  click() {
    this.tone({ freq: 880, type: 'triangle', dur: 0.05, gain: 0.06 });
  }
}
