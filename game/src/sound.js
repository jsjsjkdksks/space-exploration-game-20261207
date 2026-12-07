// Tiny WebAudio bleeps, generated, no files: a pickup blip, a survey chime, an
// impact thud and a win arpeggio. The audio context starts only after a user
// gesture (a key or a click), so screenshot scenes stay silent, and every call
// is guarded: no audio device, no sound, no crash.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gain, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator();
      const amp = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      amp.gain.setValueAtTime(gain, ctx.currentTime + when);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + seconds);
      oscillator.connect(amp);
      amp.connect(ctx.destination);
      oscillator.start(ctx.currentTime + when);
      oscillator.stop(ctx.currentTime + when + seconds);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  return {
    /** True while the scan key is held: call once on any user gesture to unlock audio. */
    unlock() {
      ensure();
    },
    pickup() {
      tone(880, 0.12, 'sine', 0.12);
      tone(1320, 0.1, 'sine', 0.08, 0.06);
    },
    fuel() {
      tone(520, 0.14, 'triangle', 0.1);
      tone(780, 0.12, 'triangle', 0.08, 0.07);
    },
    survey() {
      tone(523, 0.16, 'sine', 0.12);
      tone(659, 0.16, 'sine', 0.12, 0.1);
      tone(784, 0.28, 'sine', 0.12, 0.2);
    },
    hit() {
      tone(140, 0.25, 'sawtooth', 0.14);
      tone(90, 0.3, 'square', 0.08, 0.02);
    },
    win() {
      tone(523, 0.18, 'sine', 0.12);
      tone(659, 0.18, 'sine', 0.12, 0.14);
      tone(784, 0.18, 'sine', 0.12, 0.28);
      tone(1047, 0.4, 'sine', 0.12, 0.42);
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
