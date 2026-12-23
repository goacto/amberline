export function createAudio() {
  let ctx = null;

  function unlock() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  function tone(freq, duration, type, gain, slide = 0) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock,
    gate() {
      tone(620, 0.12, "triangle", 0.05, 280);
      tone(930, 0.16, "sine", 0.03, 120);
    },
    near() {
      tone(240, 0.08, "square", 0.025, 80);
    },
    crash() {
      tone(140, 0.28, "sawtooth", 0.06, -90);
    },
    toggle() {
      tone(420, 0.1, "sine", 0.03, 160);
    },
    restart() {
      tone(300, 0.1, "triangle", 0.035, 180);
    },
  };
}
