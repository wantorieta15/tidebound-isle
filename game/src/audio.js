// Tidebound Isle — tiny synthesized sounds. No audio files, no network: every
// sound is an oscillator shaped in code, so the game stays a handful of files.
export function createAudio() {
  let audioCtx = null;
  let muted = false;

  function ensure() {
    if (audioCtx) return audioCtx;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctor();
    } catch {
      audioCtx = null;
    }
    return audioCtx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    chop() { tone(170, 0.09, 'triangle', 0.16, 85); },
    pickup() { tone(740, 0.1, 'sine', 0.14, 1100); },
    craft() { tone(523, 0.12, 'sine', 0.14); setTimeout(() => tone(784, 0.16, 'sine', 0.14), 90); },
    eat() { tone(420, 0.08, 'sine', 0.12, 300); },
    drink() { tone(500, 0.14, 'sine', 0.12, 900); },
    hurt() { tone(130, 0.22, 'sawtooth', 0.2, 55); },
    sharkDown() { tone(300, 0.18, 'square', 0.1, 110); },
    dawn() { tone(392, 0.2, 'sine', 0.1); setTimeout(() => tone(587, 0.3, 'sine', 0.1), 140); },
    storm() { tone(90, 0.5, 'sawtooth', 0.08, 60); },
  };
}
