// Procedural turntable sounds via the Web Audio API — no audio files involved.
let ctx = null;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Warm crackle: brown-ish hiss + sparse pops of random size, with a soft low rumble. */
function crackleBuffer(c, seconds) {
  const sr = c.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let brown = 0;
    let pop = 0;
    let popDecay = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.02 * white) / 1.02; // brown noise → warm surface rumble
      // pops: rare clicks, occasionally a bigger "tick"
      if (Math.random() < 0.00035) {
        pop = (Math.random() < 0.15 ? 0.9 : 0.35) * (Math.random() < 0.5 ? -1 : 1);
        popDecay = 0.55 + Math.random() * 0.3;
      }
      const sample = brown * 1.6 + white * 0.006 + pop;
      pop *= popDecay;
      // record rotation (33⅓ rpm ≈ 0.555 Hz) modulates the noise a little
      const wobble = 0.85 + 0.15 * Math.sin((2 * Math.PI * 0.555 * i) / sr + ch);
      d[i] = sample * wobble;
    }
  }
  return buf;
}

/** Needle drop: soft mechanical thump + brief stylus scrape. */
function needleDrop(c, at, out) {
  // thump
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(95, at);
  osc.frequency.exponentialRampToValueAtTime(42, at + 0.18);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.55, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + 0.35);

  // scrape (filtered noise burst)
  const len = Math.floor(c.sampleRate * 0.12);
  const nb = c.createBuffer(1, len, c.sampleRate);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < len; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  src.buffer = nb;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400;
  bp.Q.value = 0.8;
  const ng = c.createGain();
  ng.gain.value = 0.18;
  src.connect(bp).connect(ng).connect(out);
  src.start(at + 0.01);
}

/**
 * Plays the "needle on the record" moment: drop + a few seconds of warm crackle.
 * Returns a stop() function that lifts the needle early.
 */
export function playNeedleDrop({ seconds = 3.2, volume = 0.5 } = {}) {
  const c = audioCtx();
  if (!c) return () => {};
  const now = c.currentTime + 0.02;
  const master = c.createGain();
  master.gain.value = volume;
  // warmth: cut harsh highs, keep a gentle presence
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5200;
  lp.Q.value = 0.4;
  const hs = c.createBiquadFilter();
  hs.type = 'highshelf';
  hs.frequency.value = 3000;
  hs.gain.value = -6;
  master.connect(lp).connect(hs).connect(c.destination);

  needleDrop(c, now, master);

  const src = c.createBufferSource();
  src.buffer = crackleBuffer(c, seconds + 0.5);
  const cg = c.createGain();
  cg.gain.setValueAtTime(0.0001, now);
  cg.gain.exponentialRampToValueAtTime(0.35, now + 0.25);
  cg.gain.setValueAtTime(0.35, now + seconds - 0.8);
  cg.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  src.connect(cg).connect(master);
  src.start(now + 0.05);
  src.stop(now + seconds + 0.1);

  return () => {
    const t = c.currentTime;
    cg.gain.cancelScheduledValues(t);
    cg.gain.setValueAtTime(cg.gain.value, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    try {
      src.stop(t + 0.2);
    } catch {
      /* already stopped */
    }
  };
}

/** Needle lift: tiny click + short fade of surface noise. */
export function playNeedleLift(volume = 0.35) {
  const c = audioCtx();
  if (!c) return;
  const at = c.currentTime + 0.01;
  const len = Math.floor(c.sampleRate * 0.06);
  const b = c.createBuffer(1, len, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  const s = c.createBufferSource();
  s.buffer = b;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1500;
  const g = c.createGain();
  g.gain.value = volume;
  s.connect(f).connect(g).connect(c.destination);
  s.start(at);
}

/** Subtle mechanical "click" when switching 33⅓ / 45. */
export function playSpeedSwitch(volume = 0.25) {
  const c = audioCtx();
  if (!c) return;
  const at = c.currentTime + 0.01;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(1800, at);
  o.frequency.exponentialRampToValueAtTime(600, at + 0.03);
  g.gain.setValueAtTime(volume, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + 0.06);
}
