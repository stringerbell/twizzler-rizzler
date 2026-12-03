// Tiny bleep-bloop sound effects, no sound files needed.
let ac = null;
let muted = false;

function ctx() {
  if (muted) return null;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  } catch {
    return null;
  }
}

function tone(freq, dur = 0.1, type = 'square', vol = 0.06, slideTo = 0, delay = 0) {
  const a = ctx();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  setMuted(m) {
    muted = !!m;
  },
  jump: () => tone(320, 0.14, 'square', 0.05, 640),
  coin: () => { tone(988, 0.07, 'square', 0.05); tone(1319, 0.12, 'square', 0.05, 0, 0.07); },
  click: () => tone(520 + Math.random() * 120, 0.05, 'triangle', 0.08),
  pop: () => tone(700, 0.08, 'sine', 0.08, 1400),
  hit: () => tone(180, 0.3, 'sawtooth', 0.08, 50),
  bad: () => tone(160, 0.18, 'square', 0.06, 110),
  good: () => { tone(660, 0.08, 'triangle', 0.08); tone(880, 0.12, 'triangle', 0.08, 0, 0.08); },
  buy: () => { tone(523, 0.08, 'square', 0.05); tone(659, 0.08, 'square', 0.05, 0, 0.08); tone(784, 0.16, 'square', 0.05, 0, 0.16); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.05, 0, i * 0.11)),
  throw: () => tone(500, 0.15, 'sine', 0.06, 200),
  splat: () => tone(240, 0.12, 'sawtooth', 0.07, 90),
  siren: () => { tone(700, 0.25, 'sine', 0.04, 950); tone(950, 0.25, 'sine', 0.04, 700, 0.25); },
  tick: () => tone(1200, 0.03, 'square', 0.03),
};
