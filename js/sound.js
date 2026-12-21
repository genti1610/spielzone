// Lightweight procedural Web Audio synthesizer (zero external audio files)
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
    if (!this.muted) this.tone(520, 0.06, 'sine', 0.08);
    return this.muted;
  }

  tone(freq = 440, duration = 0.08, type = 'sine', volume = 0.1, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  click() {
    this.tone(620, 0.04, 'triangle', 0.07, 480);
  }

  score() {
    this.tone(560, 0.07, 'triangle', 0.08, 840);
  }

  powerup() {
    this.tone(440, 0.09, 'sine', 0.09, 660);
    setTimeout(() => this.tone(660, 0.12, 'sine', 0.09, 990), 55);
  }

  hit() {
    this.tone(190, 0.12, 'sawtooth', 0.09, 75);
  }

  jump() {
    this.tone(240, 0.09, 'triangle', 0.08, 520);
  }

  gameover() {
    this.tone(330, 0.14, 'sawtooth', 0.08, 220);
    setTimeout(() => this.tone(220, 0.24, 'sawtooth', 0.08, 90), 110);
  }
}

export const sound = new SoundEngine();
