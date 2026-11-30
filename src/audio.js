// Tiny WebAudio synth: all sound effects are generated, no audio files.
const Sfx = {
  ctx: null,
  muted: false,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
  },

  tone(f0, f1, dur, type = 'square', vol = 0.08, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur);
  },

  noise(dur, vol = 0.1, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = buf;
    g.gain.value = vol;
    s.connect(g).connect(this.ctx.destination);
    s.start(t);
  },

  shoot()    { this.tone(900, 120, 0.09, 'square', 0.05); this.noise(0.05, 0.04); },
  hit()      { this.tone(220, 90, 0.06, 'sawtooth', 0.06); },
  die()      { this.noise(0.18, 0.12); this.tone(260, 50, 0.18, 'sawtooth', 0.07); },
  hurt()     { this.tone(180, 40, 0.3, 'square', 0.1); this.noise(0.15, 0.1); },
  levelUp()  { [0, 1, 2, 3].forEach((i) => this.tone(330 * Math.pow(1.26, i), 330 * Math.pow(1.26, i), 0.14, 'square', 0.07, i * 0.1)); },
  start()    { [0, 1].forEach((i) => this.tone(440 * (1 + i * 0.5), 440 * (1 + i * 0.5), 0.1, 'square', 0.07, i * 0.08)); },
  gameOver() { [0, 1, 2, 3].forEach((i) => this.tone(300 - i * 50, 280 - i * 50, 0.3, 'triangle', 0.1, i * 0.22)); },
};
