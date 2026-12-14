// Moonpool Angler — every sound is synthesised with WebAudio at runtime:
// no audio files, no network. A tiny plucked-string + water-noise kit tuned
// to the dusk mood. All entry points are safe before the first user gesture
// (the context is created lazily and resumed on input).

let ctx = null;
let master = null;
let muted = false;
let ambienceStarted = false;

export function ensureAudio() {
  if (typeof window === 'undefined') return null;
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
  startAmbience();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}
export function isMuted() { return muted; }

// Slow filtered noise = waves against the pier, forever, very quiet.
function startAmbience() {
  if (!ctx || ambienceStarted) return;
  ambienceStarted = true;
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;      // brown-ish
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.16;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.07;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(); lfo.start();
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.2, vol = 0.2, delay = 0 }) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.25, vol = 0.2, freq = 1200, q = 0.8, delay = 0, sweepTo = null }) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

// --- The game's vocabulary -------------------------------------------------

export const sfx = {
  cast() { noiseBurst({ dur: 0.38, vol: 0.16, freq: 700, sweepTo: 2600, q: 1.4 }); },
  splash(big = false) {
    noiseBurst({ dur: big ? 0.5 : 0.28, vol: big ? 0.3 : 0.18, freq: 900, sweepTo: 300, q: 0.7 });
    tone({ freq: 320, end: 90, type: 'sine', dur: 0.22, vol: 0.1 });
  },
  nibble() { tone({ freq: 880, end: 660, type: 'sine', dur: 0.09, vol: 0.07 }); },
  bite() {
    tone({ freq: 1320, end: 990, type: 'triangle', dur: 0.16, vol: 0.22 });
    tone({ freq: 1760, end: 1320, type: 'triangle', dur: 0.2, vol: 0.16, delay: 0.07 });
    noiseBurst({ dur: 0.2, vol: 0.14, freq: 1600, sweepTo: 500 });
  },
  hook(perfect = false) {
    tone({ freq: perfect ? 1046 : 784, type: 'triangle', dur: 0.18, vol: 0.2 });
    if (perfect) tone({ freq: 1568, type: 'triangle', dur: 0.3, vol: 0.18, delay: 0.09 });
    noiseBurst({ dur: 0.3, vol: 0.2, freq: 1100, sweepTo: 350 });
  },
  reelClick() { tone({ freq: 2200, type: 'square', dur: 0.03, vol: 0.035 }); },
  strain() { tone({ freq: 180, end: 240, type: 'sawtooth', dur: 0.14, vol: 0.045 }); },
  snap() {
    noiseBurst({ dur: 0.16, vol: 0.3, freq: 3000, sweepTo: 400, q: 2 });
    tone({ freq: 520, end: 130, type: 'triangle', dur: 0.4, vol: 0.16, delay: 0.03 });
  },
  escape() { tone({ freq: 660, end: 330, type: 'sine', dur: 0.45, vol: 0.14 }); },
  catchFish(rarity = 0) {
    const base = [523, 587, 659, 784, 880][Math.min(4, rarity)];
    [0, 4, 7, 12].forEach((semi, i) => {
      tone({ freq: base * Math.pow(2, semi / 12), type: 'triangle', dur: 0.34, vol: 0.18, delay: i * 0.09 });
    });
    noiseBurst({ dur: 0.45, vol: 0.16, freq: 1000, sweepTo: 320, delay: 0.02 });
  },
  coin() {
    tone({ freq: 1568, type: 'square', dur: 0.08, vol: 0.06 });
    tone({ freq: 2093, type: 'square', dur: 0.16, vol: 0.06, delay: 0.07 });
  },
  buy() { sfx.coin(); tone({ freq: 784, type: 'triangle', dur: 0.22, vol: 0.14, delay: 0.12 }); },
  denied() { tone({ freq: 196, end: 147, type: 'triangle', dur: 0.22, vol: 0.14 }); },
  dayBell() {
    tone({ freq: 659, type: 'sine', dur: 0.9, vol: 0.16 });
    tone({ freq: 988, type: 'sine', dur: 0.7, vol: 0.07, delay: 0.02 });
  },
  fanfare() {
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.5, vol: 0.18, delay: i * 0.13 }));
  },
};
