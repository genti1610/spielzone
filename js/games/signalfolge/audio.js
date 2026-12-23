// The voice of Echo Pads: a struck glass key (two sines, one bends the other), with a soft echo behind it.
export const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Notes from pad 1 on. They come from one minor scale with five notes, so every sequence sounds like a phrase.
export const TUNING = {
  4: [62, 65, 69, 72],
  6: [60, 62, 65, 67, 69, 74],
  9: [57, 60, 62, 65, 67, 69, 72, 74, 77],
};

export function createVoice(sound) {
  let bus = null;

  function open() {
    const ctx = sound.ensureContext();
    if (!ctx) return null;
    if (bus?.ctx === ctx) return bus;
    const input = ctx.createGain();
    const out = ctx.createGain();
    const press = ctx.createDynamicsCompressor();
    out.gain.value = 0.62;
    press.threshold.value = -16;
    press.ratio.value = 3;
    input.connect(out);
    // echo: two taps that answer from the other side, darker each time
    const send = ctx.createGain();
    send.gain.value = 0.26;
    input.connect(send);
    const left = ctx.createDelay(1);
    const right = ctx.createDelay(1);
    left.delayTime.value = 0.21;
    right.delayTime.value = 0.21;
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 1500;
    const again = ctx.createGain();
    again.gain.value = 0.42;
    const pan = (v) => { if (!ctx.createStereoPanner) return ctx.createGain(); const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
    const pl = pan(-0.65);
    const pr = pan(0.65);
    send.connect(dark);
    dark.connect(left);
    left.connect(pl).connect(out);
    left.connect(right);
    right.connect(pr).connect(out);
    right.connect(again).connect(dark);
    out.connect(press).connect(ctx.destination);
    bus = { ctx, input, nodes: [input, out, press, send, left, right, dark, again, pl, pr] };
    return bus;
  }

  /** side: -1 left .. 1 right */
  function note(midi, seconds = 0.4, volume = 0.3, side = 0) {
    const b = open();
    if (!b) return;
    const { ctx } = b;
    const now = ctx.currentTime + 0.004;
    const f = freq(midi);
    const tail = Math.max(0.55, seconds * 1.6);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(volume, now + 0.005);
    amp.gain.exponentialRampToValueAtTime(volume * 0.42, now + 0.16);
    amp.gain.exponentialRampToValueAtTime(0.0006, now + tail);
    const osc = (type, hz) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.start(now); o.stop(now + tail + 0.03); return o; };
    const body = osc('sine', f);
    const strike = osc('sine', f * 3.01);
    const bend = ctx.createGain();
    bend.gain.setValueAtTime(f * 1.5, now);
    bend.gain.exponentialRampToValueAtTime(f * 0.06, now + 0.26);
    strike.connect(bend).connect(body.frequency);
    const warm = osc('triangle', f / 2);
    const low = ctx.createGain();
    low.gain.value = 0.32;
    warm.connect(low).connect(amp);
    body.connect(amp);
    let end = amp;
    if (ctx.createStereoPanner) {
      end = ctx.createStereoPanner();
      end.pan.value = side * 0.4;
      amp.connect(end);
    }
    end.connect(b.input);
    body.onended = () => { end.disconnect(); amp.disconnect(); };
  }

  return {
    note,
    /** The wrong pad: two low strings that rub against each other. */
    wrong() { note(38, 0.7, 0.34, -0.2); note(39, 0.7, 0.3, 0.2); },
    /** Round done: the fifth and the octave above the last note, quietly. */
    done(midi) { note(midi + 7, 0.2, 0.07, -0.5); note(midi + 12, 0.3, 0.06, 0.5); },
    close() {
      if (!bus) return;
      const { nodes, ctx } = bus;
      bus = null;
      nodes[1].gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => nodes.forEach((n) => n.disconnect()), 250);
    },
  };
}
