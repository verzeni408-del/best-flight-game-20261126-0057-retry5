// audio.js — tiny WebAudio synth, no audio files: engine hum that follows the
// throttle, a chime for rings, a thud for crashes. Silent until the player
// first interacts (browser autoplay rule), and fully optional.

export function createAudio() {
  let ctx = null, engineOsc = null, engineOsc2 = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 35;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    setEngine(throttle, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.045 + throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(58 + throttle * 96, ctx.currentTime, 0.1);
      engineOsc2.frequency.setTargetAtTime(29 + throttle * 48, ctx.currentTime, 0.1);
    },
    ring() { tone(880, 0.28); tone(1318, 0.4, 'sine', 0.14, 0.09); },
    miss() { tone(220, 0.25, 'triangle', 0.1); },
    land() { tone(523, 0.3); tone(659, 0.3, 'sine', 0.15, 0.12); tone(784, 0.5, 'sine', 0.15, 0.24); },
    crash() {
      if (!ctx || muted) return;
      const dur = 0.5;
      const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = 0.3;
      src.buffer = buf; src.connect(g); g.connect(ctx.destination);
      src.start();
      tone(70, 0.6, 'sine', 0.25);
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
  };
}
