// Wüstensprint: effects and a quiet plucked tune that follows region and pace.
export class Audio {
  constructor(sound) {
    this.sound = sound;
    this.on = true;
    this.next = 0;
    this.beat = 0;
    this.region = 'duenen';
    this.seed = 1;
  }

  tone(...a) { this.sound?.tone?.(...a); }
  noise(...a) { this.sound?.noise?.(...a); }

  jump() { this.tone(300, 0.12, 'triangle', 0.075, 620); this.noise(0.05, 0.03, 900); }
  flap() { this.noise(0.1, 0.07, 520); this.tone(420, 0.1, 'sine', 0.05, 560); }
  land(k) { this.noise(0.07, 0.03 + k * 0.05, 340); this.tone(120, 0.06, 'sine', 0.05 + k * 0.05, 70); }
  slide() { this.noise(0.32, 0.055, 1100); }
  stomp(n) { const f = 380 * 1.122 ** Math.min(8, n * 2); this.tone(150, 0.09, 'triangle', 0.11, 90); this.tone(f, 0.14, 'triangle', 0.08, f * 1.5); }
  spring() { this.tone(180, 0.24, 'triangle', 0.1, 760); }
  jar() { this.noise(0.12, 0.09, 2600); this.tone(880, 0.05, 'triangle', 0.05, 500); }
  crash() { this.noise(0.22, 0.09, 240); this.tone(90, 0.2, 'sine', 0.09, 45); }
  date(n) { const f = [784, 880, 988, 1175, 1319][n % 5]; this.tone(f, 0.07, 'sine', 0.045, f * 1.02); }
  rose() { [659, 988, 1319].forEach((f, i) => this.later(i * 70, () => this.tone(f, 0.22, 'sine', 0.075, f))); }
  scarf() { [523, 784].forEach((f, i) => this.later(i * 80, () => this.tone(f, 0.16, 'triangle', 0.07, f))); }
  hit() { this.noise(0.14, 0.1, 420); this.tone(330, 0.2, 'triangle', 0.1, 120); }
  splash() { this.noise(0.4, 0.1, 700); this.tone(240, 0.3, 'sine', 0.06, 80); }
  dead() { [330, 262, 196].forEach((f, i) => this.later(120 + i * 130, () => this.tone(f, 0.24, 'triangle', 0.08, f * 0.94))); }
  won() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.later(i * 95, () => this.tone(f, 0.28, 'triangle', 0.08, f))); }
  star(i) { const f = 784 * 1.26 ** i; this.tone(f, 0.25, 'sine', 0.09, f * 1.01); this.noise(0.05, 0.03, 3000); }
  click() { this.tone(520, 0.045, 'triangle', 0.06, 400); }
  count(last) { this.tone(last ? 880 : 440, last ? 0.3 : 0.12, 'triangle', 0.09); }

  later(ms, fn) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    (this.timers ||= new Set()).add(id);
  }

  /** Call every frame while running. Notes are scheduled a little ahead of time. */
  music(pace, region, night) {
    const s = this.sound;
    if (!this.on || !s || s.muted) return;
    const ctx = s.ensureContext?.();
    if (!ctx || ctx.state !== 'running') return;
    const step = 60 / (96 + pace * 44) / 2;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    const scales = { duenen: [0, 2, 4, 7, 9], schlucht: [0, 3, 5, 7, 10], oase: [0, 2, 4, 7, 11], ruinen: [0, 2, 3, 7, 8], sturm: [0, 1, 5, 7, 8], markt: [0, 2, 3, 7, 9] };
    const scale = scales[region] || scales.duenen;
    while (this.next < ctx.currentTime + 0.12) {
      const b = this.beat;
      const bar = Math.floor(b / 16);
      const rand = (n) => {
        const v = Math.sin((bar % 4) * 91.7 + n * 47.3 + scale[1] * 13.1) * 43758.5;
        return v - Math.floor(v);
      };
      const root = 146.8 * 2 ** ([0, 0, 5, 7][bar % 4] / 12) * (night ? 0.944 : 1);
      const i = b % 16;
      if (i % 8 === 0 || i === 6) this.pluck(ctx, root / 2, this.next, 0.05, 0.5);
      if (rand(i) > 0.42 || i % 4 === 0) this.pluck(ctx, root * 2 * 2 ** (scale[Math.floor(rand(i + 20) * 5)] / 12) * (rand(i + 40) > 0.75 ? 2 : 1), this.next, 0.024, 0.34);
      if (i % 2 === 1) this.tick(ctx, this.next, i % 4 === 3 ? 0.014 : 0.007);
      this.beat += 1;
      this.next += step * (i % 2 ? 0.9 : 1.1);
    }
  }

  pluck(ctx, f, at, volume, length) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.value = f;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(f * 6, at);
    filter.frequency.exponentialRampToValueAtTime(f * 1.5, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0004, at + length);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  tick(ctx, at, volume) {
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      this.noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    }
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = this.noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.value = 5200;
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(at);
  }

  destroy() {
    for (const id of this.timers || []) clearTimeout(id);
  }
}
