// audio.js — tiny WebAudio sound effects, no audio files.
//
// Everything is synthesized: a kick thump, a referee whistle, a goal cheer
// (crowd noise + a rising line), and a UI click. The context is created on
// the first key press so browsers allow it; muted state is kept here.

let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowpass) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export function sfxKick(hard) {
  tone(hard ? 130 : 170, 0.09, 'sine', 0.5, 0, 55);
  noiseBurst(0.05, 0.15, 900);
}

export function sfxPass() {
  tone(220, 0.06, 'sine', 0.25, 0, 90);
}

export function sfxBounce() {
  tone(300, 0.05, 'sine', 0.12, 0, 140);
}

export function sfxWhistle(blasts) {
  for (let i = 0; i < blasts; i++) {
    tone(2350, 0.28, 'square', 0.12, i * 0.36);
    tone(2480, 0.28, 'square', 0.08, i * 0.36);
  }
}

export function sfxGoal() {
  noiseBurst(1.4, 0.5, 1400);
  tone(523, 0.16, 'triangle', 0.25, 0.05);
  tone(659, 0.16, 'triangle', 0.25, 0.2);
  tone(784, 0.3, 'triangle', 0.3, 0.35);
  tone(1047, 0.4, 'triangle', 0.25, 0.55);
}

export function sfxClick() {
  tone(660, 0.05, 'sine', 0.2);
}
