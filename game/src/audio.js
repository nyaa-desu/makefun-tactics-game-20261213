// Tiny WebAudio synth: no assets, every sound is two oscillators and an envelope.
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  step:   () => tone(220, 0.05, 'triangle', 0.035),
  move:   () => { tone(392, 0.09, 'triangle', 0.07); tone(523, 0.1, 'triangle', 0.07, null, 0.07); },
  swing:  () => tone(900, 0.12, 'sawtooth', 0.04, 240),
  hit:    () => { tone(160, 0.16, 'square', 0.1, 70); tone(880, 0.08, 'triangle', 0.05, 440); },
  crit:   () => { tone(1200, 0.2, 'square', 0.08, 300); tone(140, 0.24, 'square', 0.12, 60, 0.03); },
  miss:   () => tone(500, 0.14, 'sine', 0.06, 900),
  heal:   () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'sine', 0.08, null, i * 0.09)),
  death:  () => tone(330, 0.5, 'triangle', 0.1, 55),
  turn:   () => { tone(440, 0.12, 'triangle', 0.08); tone(587, 0.16, 'triangle', 0.08, null, 0.11); },
  enemy:  () => { tone(196, 0.2, 'triangle', 0.09); tone(185, 0.26, 'triangle', 0.09, null, 0.16); },
  win:    () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.1, null, i * 0.14)),
  lose:   () => [392, 370, 349, 262].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.22)),
  error:  () => tone(140, 0.12, 'square', 0.05),
};
