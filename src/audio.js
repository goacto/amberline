const MUTE_KEY = "amberline-muted";
const MASTER_LEVEL = 0.34;

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMuted(muted) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore private-mode storage failures; mute still works for the session.
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let humBus = null;
  let humOscA = null;
  let humOscB = null;
  let humFilter = null;
  let whooshFilter = null;
  let whooshGain = null;
  let noiseNode = null;
  let noiseBuffer = null;
  let unlocked = false;
  let muted = readMuted();
  let humActive = false;
  let lastLaneAt = 0;
  const listeners = new Set();

  function notify() {
    for (const listener of listeners) listener(muted);
  }

  function makeNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 1.2);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function ensure() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL;
    master.connect(ctx.destination);

    noiseBuffer = makeNoiseBuffer(ctx);

    humBus = ctx.createGain();
    humBus.gain.value = 0;
    humFilter = ctx.createBiquadFilter();
    humFilter.type = "lowpass";
    humFilter.frequency.value = 420;
    humFilter.Q.value = 0.7;

    humOscA = ctx.createOscillator();
    humOscA.type = "sawtooth";
    humOscA.frequency.value = 68;
    humOscB = ctx.createOscillator();
    humOscB.type = "sine";
    humOscB.frequency.value = 136;

    const humMix = ctx.createGain();
    humMix.gain.value = 0.22;
    humOscA.connect(humFilter);
    humOscB.connect(humMix);
    humMix.connect(humFilter);
    humFilter.connect(humBus);
    humBus.connect(master);
    humOscA.start();
    humOscB.start();

    whooshFilter = ctx.createBiquadFilter();
    whooshFilter.type = "bandpass";
    whooshFilter.frequency.value = 780;
    whooshFilter.Q.value = 0.85;
    whooshGain = ctx.createGain();
    whooshGain.gain.value = 0;
    noiseNode = ctx.createBufferSource();
    noiseNode.buffer = noiseBuffer;
    noiseNode.loop = true;
    noiseNode.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(master);
    noiseNode.start();

    ctx.addEventListener("statechange", () => {
      if (ctx.state === "interrupted" || ctx.state === "suspended") humActive = false;
    });

    return ctx;
  }

  function applyMute() {
    if (!master || !ctx) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, now, 0.02);
  }

  function unlock() {
    const audioCtx = ensure();
    if (!audioCtx) return;
    unlocked = true;
    if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
      audioCtx.resume().catch(() => {});
    }
    applyMute();
  }

  function ready() {
    return Boolean(ctx && unlocked && ctx.state === "running");
  }

  function envGain(peak, duration, attack = 0.008) {
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    amp.connect(master);
    return amp;
  }

  function tone({ freq, duration, type = "sine", gain = 0.08, slide = 0, delay = 0, filterFreq = 0 }) {
    if (!ready()) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;
      osc.connect(filter);
      filter.connect(amp);
    } else {
      osc.connect(amp);
    }
    amp.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function noiseBurst({ duration = 0.12, gain = 0.08, freq = 900, q = 0.8, type = "bandpass" }) {
    if (!ready() || !noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const amp = envGain(gain, duration, 0.004);
    src.connect(filter);
    filter.connect(amp);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function setHum(active, speed = 20, vx = 0) {
    if (!ctx || !humBus) return;
    const now = ctx.currentTime;
    const shouldRun = Boolean(active && unlocked && ctx.state === "running");
    humActive = shouldRun;
    const speedNorm = clamp((speed - 18) / 24, 0, 1);
    const thrust = shouldRun ? 0.045 + speedNorm * 0.055 + Math.min(0.03, Math.abs(vx) * 0.006) : 0;
    const whoosh = shouldRun ? 0.018 + speedNorm * 0.03 : 0;
    humBus.gain.setTargetAtTime(thrust, now, 0.08);
    whooshGain.gain.setTargetAtTime(whoosh, now, 0.1);
    humOscA.frequency.setTargetAtTime(64 + speedNorm * 28 + Math.abs(vx) * 1.4, now, 0.12);
    humOscB.frequency.setTargetAtTime(128 + speedNorm * 46, now, 0.12);
    humFilter.frequency.setTargetAtTime(340 + speedNorm * 280, now, 0.12);
    whooshFilter.frequency.setTargetAtTime(620 + speedNorm * 540 + vx * 18, now, 0.1);
  }

  function setMuted(next) {
    muted = Boolean(next);
    writeMuted(muted);
    if (!ctx) ensure();
    applyMute();
    if (muted) setHum(false);
    notify();
    return muted;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && unlocked) unlock();
    if (document.visibilityState === "hidden") setHum(false);
  });

  return {
    unlock,
    isMuted: () => muted,
    isUnlocked: () => unlocked,
    setMuted,
    toggleMute() {
      unlock();
      const next = setMuted(!muted);
      if (!next) this.ui();
      return next;
    },
    onMuteChange(listener) {
      listeners.add(listener);
      listener(muted);
      return () => listeners.delete(listener);
    },
    hum: setHum,
    ui() {
      tone({ freq: 740, duration: 0.045, type: "triangle", gain: 0.045, slide: 80 });
      tone({ freq: 1180, duration: 0.03, type: "sine", gain: 0.02, delay: 0.012 });
    },
    lane() {
      if (!ready()) return;
      if (ctx.currentTime - lastLaneAt < 0.07) return;
      lastLaneAt = ctx.currentTime;
      tone({ freq: 920, duration: 0.038, type: "square", gain: 0.028, slide: -180, filterFreq: 2400 });
      noiseBurst({ duration: 0.03, gain: 0.03, freq: 2400, q: 1.4, type: "highpass" });
    },
    gate(streak = 1) {
      const step = clamp(streak, 1, 12);
      const root = 392 * 2 ** ((step - 1) / 12);
      tone({ freq: root, duration: 0.16, type: "triangle", gain: 0.07, slide: 18 });
      tone({ freq: root * 1.5, duration: 0.2, type: "sine", gain: 0.045, delay: 0.03 });
      tone({ freq: root * 2, duration: 0.24, type: "sine", gain: 0.03, delay: 0.055 });
      if (step >= 4) tone({ freq: root * 2.5, duration: 0.18, type: "triangle", gain: 0.022, delay: 0.08 });
    },
    near() {
      tone({ freq: 280, duration: 0.07, type: "triangle", gain: 0.04, slide: 90 });
      noiseBurst({ duration: 0.06, gain: 0.035, freq: 1400, q: 0.7 });
    },
    crash() {
      setHum(false);
      tone({ freq: 92, duration: 0.34, type: "sine", gain: 0.16, slide: -48 });
      tone({ freq: 148, duration: 0.22, type: "sawtooth", gain: 0.05, slide: -70, filterFreq: 420 });
      noiseBurst({ duration: 0.2, gain: 0.12, freq: 180, q: 0.6, type: "lowpass" });
    },
    toggle() {
      this.ui();
    },
    restart() {
      tone({ freq: 320, duration: 0.09, type: "triangle", gain: 0.05, slide: 160 });
      tone({ freq: 480, duration: 0.12, type: "sine", gain: 0.03, delay: 0.04, slide: 80 });
    },
  };
}
