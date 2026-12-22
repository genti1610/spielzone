// Procedural Web Audio Synthesizer — tactile hardware clicks, board thuds, card swishes & arcade cues
const MUTE_KEY = 'spielzone_muted';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem(MUTE_KEY) === '1';
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(value) {
    this.muted = Boolean(value);
    localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
  }

  toggleMute() {
    this.setMuted(!this.muted);
    if (!this.muted) this.tone(520, 0.05, 'sine', 0.07);
    return this.muted;
  }

  tone(freq = 440, duration = 0.08, type = 'sine', volume = 0.09, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  noise(duration = 0.06, volume = 0.06, filterFreq = 1400) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  click() {
    this.tone(640, 0.035, 'triangle', 0.06, 480);
  }

  place() {
    this.tone(210, 0.055, 'triangle', 0.1, 130);
    this.noise(0.025, 0.035, 900);
  }

  card() {
    this.noise(0.055, 0.05, 2200);
    this.tone(420, 0.04, 'sine', 0.04, 620);
  }

  dice() {
    this.tone(320, 0.03, 'triangle', 0.06, 240);
    setTimeout(() => this.tone(390, 0.03, 'triangle', 0.06, 280), 45);
    setTimeout(() => this.tone(450, 0.04, 'triangle', 0.07, 310), 95);
  }

  shoot(heavy = false) {
    this.noise(heavy ? 0.14 : 0.075, heavy ? 0.11 : 0.08, heavy ? 700 : 1400);
    this.tone(heavy ? 150 : 240, heavy ? 0.11 : 0.06, 'sawtooth', 0.09, 55);
  }

  hitmarker() {
    this.tone(1650, 0.035, 'triangle', 0.08, 1300);
  }

  clearLine(combo = 1) {
    const base = 440 * Math.pow(1.06, Math.min(12, combo - 1));
    this.tone(base, 0.08, 'triangle', 0.08, base * 1.25);
    setTimeout(() => this.tone(base * 1.25, 0.11, 'triangle', 0.08, base * 1.5), 45);
  }

  score() {
    this.tone(560, 0.065, 'triangle', 0.075, 840);
  }

  powerup() {
    this.tone(440, 0.08, 'sine', 0.08, 660);
    setTimeout(() => this.tone(660, 0.11, 'sine', 0.08, 990), 55);
  }

  hit() {
    this.tone(180, 0.11, 'sawtooth', 0.085, 70);
  }

  jump() {
    this.tone(240, 0.085, 'triangle', 0.075, 520);
  }

  gameover() {
    this.tone(320, 0.13, 'sawtooth', 0.075, 210);
    setTimeout(() => this.tone(210, 0.22, 'sawtooth', 0.075, 88), 110);
  }
}

export const sound = new SoundEngine();
