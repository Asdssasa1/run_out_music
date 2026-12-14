/**
 * Live demo audio — a small deterministic synthesiser on the Web Audio API.
 *
 * The demo ships without a single audio file. Every demo "recording" is described by a few
 * numbers ({ style, seed, medium }) and played in real time: drums, bass, chords and a lead
 * line are scheduled a fraction of a second ahead. The music is a pure function of the
 * playhead, so seeking, chapter marks and "play from track 4" work exactly like with a file.
 *
 * SynthMedia mimics the part of HTMLMediaElement the players use (play/pause/currentTime/
 * duration/volume + media events). MediaDeck puts a real <audio> element and a SynthMedia
 * behind one interface, so the player does not care which one is sounding.
 *
 * IMPORTANT: synthRuntime() must stay self-contained — no imports, no outer variables and no
 * class fields. The ZIP export embeds its source text into the standalone index.html, so the
 * time capsule can play the demo music offline as well.
 */
export function synthRuntime() {
  const EVENTS = ['loadedmetadata', 'durationchange', 'play', 'playing', 'pause', 'seeked', 'timeupdate', 'ended', 'error', 'emptied', 'progress'];

  // ------------------------------------------------------------------ deterministic helpers
  const hash = (seed, n) => {
    let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul((n | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const pat = (s) => (s ? s.split('').map((c) => (c === 'x' ? 1 : c === 'o' ? 0.5 : 0)) : null);

  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
  const PROGRESSIONS = {
    major: [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 4, 3], [0, 3, 0, 4], [5, 3, 0, 4]],
    minor: [[0, 5, 2, 6], [0, 3, 4, 0], [0, 6, 5, 6], [0, 5, 3, 4], [0, 2, 6, 5]],
    dorian: [[0, 3, 0, 3], [0, 6, 0, 3], [0, 3, 6, 3]],
  };

  // Styles: tempo range, modes and which instruments play which 16-step pattern.
  const STYLES = {
    kraut: { bpm: [118, 132], modes: ['dorian', 'minor'], intro: 2, kick: 'x.......x.......', snare: '....o.......o...', hat: 'x.x.x.x.x.x.x.x.', bass: 'drone', pad: 'organ', lead: 'arp16', wave: 'triangle' },
    disco: { bpm: [114, 124], modes: ['major', 'minor'], intro: 1, kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.', open: '..x...x...x...x.', bass: 'octave', pad: 'strings', lead: 'stab', stab: '......x.......x.', crash: true },
    synthpop: { bpm: [118, 128], modes: ['minor'], intro: 1, kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'oooooooooooooooo', bass: 'seq16', pad: 'saw', lead: 'arp16', wave: 'square' },
    punk: { bpm: [160, 182], modes: ['major', 'minor'], intro: 1, kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'eighths', pad: 'none', guitar: true, lead: 'melody', crash: true },
    folk: { bpm: [88, 102], modes: ['major'], intro: 1, shaker: 'o.o.o.o.o.o.o.o.', bass: 'sparse', pad: 'soft', lead: 'pluck8' },
    indie: { bpm: [122, 138], modes: ['major', 'minor'], intro: 1, kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'eighths', pad: 'saw', lead: 'pluck8', crash: true },
    ambient: { bpm: [64, 74], modes: ['major', 'dorian'], intro: 0, bass: 'long', pad: 'glass', lead: 'bell' },
    electro: { bpm: [124, 130], modes: ['minor'], intro: 1, kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', bass: 'acid', pad: 'none', lead: 'stab', stab: '...x.....x....x.' },
  };
  for (const k of Object.keys(STYLES)) {
    const s = STYLES[k];
    for (const p of ['kick', 'snare', 'hat', 'open', 'clap', 'shaker', 'stab']) s[p] = pat(s[p]);
  }

  // ------------------------------------------------------------------ per-context resources
  const NOISE = new WeakMap();
  const IMPULSE = new WeakMap();
  function noiseBuffer(ctx) {
    let b = NOISE.get(ctx);
    if (!b) {
      b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = b.getChannelData(0);
      let x = 22222;
      for (let i = 0; i < d.length; i++) {
        x = (Math.imul(x, 1103515245) + 12345) >>> 0;
        d[i] = (x / 2147483648) - 1;
      }
      NOISE.set(ctx, b);
    }
    return b;
  }
  function impulse(ctx) {
    let b = IMPULSE.get(ctx);
    if (!b) {
      const len = Math.floor(ctx.sampleRate * 1.6);
      b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let x = 777 + c * 999;
        for (let i = 0; i < len; i++) {
          x = (Math.imul(x, 1103515245) + 12345) >>> 0;
          d[i] = ((x / 2147483648) - 1) * Math.pow(1 - i / len, 3.2);
        }
      }
      IMPULSE.set(ctx, b);
    }
    return b;
  }

  // ------------------------------------------------------------------ voices
  function osc(ctx, dest, type, freq, t, dur, vol, o) {
    o = o || {};
    const node = ctx.createOscillator();
    node.type = type;
    node.frequency.setValueAtTime(freq, t);
    if (o.detune) node.detune.setValueAtTime(o.detune, t);
    const g = ctx.createGain();
    const att = Math.min(o.att || 0.004, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    if (o.hold) {
      g.gain.setValueAtTime(vol, t + Math.max(att, dur - (o.rel || 0.12)));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    let out = node;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(o.lp, t);
      if (o.q) f.Q.setValueAtTime(o.q, t);
      if (o.sweep) {
        f.frequency.exponentialRampToValueAtTime(o.sweep, t + Math.min(0.03, dur * 0.3));
        f.frequency.exponentialRampToValueAtTime(o.lp, t + dur * 0.9);
      }
      node.connect(f);
      out = f;
    }
    out.connect(g).connect(dest);
    node.start(t);
    node.stop(t + dur + 0.05);
  }
  const tone = (ctx, dest, type, midi, t, dur, vol, o) => osc(ctx, dest, type, mtof(midi), t, dur, vol, o);

  function noise(ctx, dest, t, dur, vol, type, freq, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (q) f.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.8);
    src.stop(t + dur + 0.02);
  }

  function kick(ctx, dest, t, v) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.4);
  }
  function snare(ctx, dest, t, v) {
    noise(ctx, dest, t, 0.17, 0.42 * v, 'highpass', 1300);
    osc(ctx, dest, 'triangle', 190, t, 0.09, 0.35 * v);
  }
  const hat = (ctx, dest, t, v, open) => noise(ctx, dest, t, open ? 0.28 : 0.05, 0.16 * v, 'highpass', 7600);
  const shaker = (ctx, dest, t, v) => noise(ctx, dest, t, 0.07, 0.09 * v, 'bandpass', 6200, 1.4);
  const crash = (ctx, dest, t, v) => noise(ctx, dest, t, 1.5, 0.09 * v, 'highpass', 5200);
  function clap(ctx, dest, t, v) {
    noise(ctx, dest, t, 0.012, 0.32 * v, 'bandpass', 1400, 0.8);
    noise(ctx, dest, t + 0.012, 0.012, 0.3 * v, 'bandpass', 1400, 0.8);
    noise(ctx, dest, t + 0.024, 0.16, 0.34 * v, 'bandpass', 1400, 0.8);
  }
  const crackle = (ctx, dest, t, v) => noise(ctx, dest, t, 0.004, v, 'highpass', 2600);

  // ------------------------------------------------------------------ programs
  /**
   * program = { style, seed, medium, duration, chapters: [{ start, end }] }
   * Every chapter (= track of a side recording) gets its own tempo, key and progression.
   */
  function prepare(program) {
    const style = STYLES[program.style] || STYLES.indie;
    const duration = Math.max(1, Number(program.duration) || 1);
    const list = program.chapters && program.chapters.length ? program.chapters : [{ start: 0, end: duration }];
    const chapters = list.map((c, i) => {
      const seed = ((program.seed >>> 0) + i * 7919) >>> 0;
      const bpm = Math.round(style.bpm[0] + hash(seed, 1) * (style.bpm[1] - style.bpm[0]));
      const mode = pick(style.modes, hash(seed, 2));
      const progs = PROGRESSIONS[mode];
      const a = Math.floor(hash(seed, 4) * progs.length);
      const b = (a + 1 + Math.floor(hash(seed, 5) * (progs.length - 1))) % progs.length;
      const motif = [];
      for (let bar = 0; bar < 4; bar++) {
        const row = [];
        for (let s = 0; s < 16; s++) {
          const density = s % 4 === 0 ? 0.55 : s % 2 === 0 ? 0.28 : 0.08;
          row.push(hash(seed, 1000 + bar * 16 + s) < density ? pick([0, 2, 4, 4, 7, 5, 2, 9], hash(seed, 2000 + bar * 16 + s)) : null);
        }
        motif.push(row);
      }
      const arp = [];
      const len = pick([4, 6, 8], hash(seed, 6));
      for (let k = 0; k < len; k++) arp.push(Math.floor(hash(seed, 300 + k) * 4));
      const end = Number.isFinite(c.end) && c.end > c.start ? c.end : duration;
      return {
        start: Math.max(0, Number(c.start) || 0),
        end: Math.min(end, duration),
        seed,
        style,
        mode,
        scale: SCALES[mode],
        root: 50 + Math.floor(hash(seed, 3) * 8),
        stepDur: 60 / bpm / 4,
        progA: progs[a],
        progB: progs[b],
        motif,
        arp,
        acid: Array.from({ length: 32 }, (_, k) => (hash(seed, 500 + k) > 0.38 ? pick([0, 12, 7, 3, 10, 0, 12], hash(seed, 600 + k)) : null)),
        breaks: (part) => part > 0 && hash(seed, 40 + part) < 0.3,
        medium: program.medium || '',
      };
    });
    return { duration, chapters };
  }

  const scaleNote = (ch, idx) => ch.root + ch.scale[((idx % 7) + 7) % 7] + 12 * Math.floor(idx / 7);
  const chordOf = (ch, deg) => [scaleNote(ch, deg), scaleNote(ch, deg + 2), scaleNote(ch, deg + 4)];

  /** Schedules everything that sounds on 16th-step `n` of chapter `ch` at context time `t`. */
  function playStep(run, ch, n, t) {
    const ctx = run.ctx;
    const dry = run.bus;
    const wet = run.wet;
    const st = ch.style;
    const sd = ch.stepDur;
    const bar = Math.floor(n / 16);
    const s = n % 16;
    const remain = ch.end - (ch.start + n * sd);
    if (remain < 1.3) return; // short silence between tracks
    const v = remain < 6 ? Math.max(0.05, (remain - 1.3) / 4.7) : 1;
    const part = Math.floor(bar / 8);
    const deg = (part % 2 ? ch.progB : ch.progA)[bar % 4];
    const chord = chordOf(ch, deg);
    const intro = bar < st.intro;
    const drums = !intro && !(ch.breaks(part) && bar % 8 < 2);
    const at = t;

    if (drums) {
      if (st.kick && st.kick[s]) kick(ctx, dry, at, 0.95 * v * st.kick[s]);
      if (st.snare && st.snare[s]) snare(ctx, dry, at, v * st.snare[s]);
      if (st.clap && st.clap[s]) clap(ctx, dry, at, v);
      if (st.open && st.open[s]) hat(ctx, dry, at, v, true);
      else if (st.hat && st.hat[s]) hat(ctx, dry, at, v * st.hat[s] * (0.75 + 0.25 * hash(ch.seed, n)), false);
      if (st.crash && s === 0 && bar % 8 === 0 && bar > 0) crash(ctx, wet, at, v);
    } else if (st.hat && !intro && s % 4 === 2) {
      hat(ctx, dry, at, 0.5 * v, false);
    }
    if (st.shaker && st.shaker[s]) shaker(ctx, dry, at, v * st.shaker[s]);

    // bass
    const bassRoot = chord[0] - 12;
    if (st.bass === 'eighths' && s % 2 === 0) tone(ctx, dry, 'sawtooth', bassRoot, at, sd * 1.8, 0.2 * v, { lp: 620 });
    else if (st.bass === 'octave' && s % 2 === 0) tone(ctx, dry, 'sawtooth', bassRoot + (s % 4 === 2 ? 12 : 0), at, sd * 1.6, 0.19 * v, { lp: 900 });
    else if (st.bass === 'drone' && s % 2 === 0) tone(ctx, dry, 'sawtooth', ch.root - 12, at, sd * 1.7, 0.17 * v, { lp: 520 });
    else if (st.bass === 'sparse' && (s === 0 || s === 8)) tone(ctx, dry, 'triangle', bassRoot, at, sd * 7, 0.3 * v);
    else if (st.bass === 'seq16') {
      const off = [0, 0, 12, 0, 7, 0, 12, 7][(s + bar) % 8];
      tone(ctx, dry, 'square', bassRoot + off, at, sd * 0.9, 0.1 * v, { lp: 780 });
    } else if (st.bass === 'acid') {
      const off = ch.acid[(bar % 2) * 16 + s];
      if (off !== null) tone(ctx, dry, 'sawtooth', bassRoot + off, at, sd * 0.95, 0.15 * v, { lp: 260, q: 11, sweep: 1900 + 1500 * hash(ch.seed, n) });
    } else if (st.bass === 'long' && s === 0 && bar % 2 === 0) tone(ctx, dry, 'sine', bassRoot, at, sd * 32, 0.26 * v, { att: 1.2, hold: true, rel: 2 });

    // chords
    if (st.pad === 'strings' && s === 0) for (const m of chord) for (const d of [-7, 7]) tone(ctx, wet, 'sawtooth', m, at, sd * 16, 0.022 * v, { lp: 1700, detune: d, att: 0.3, hold: true, rel: 0.4 });
    else if (st.pad === 'organ' && s === 0) for (const m of chord) { tone(ctx, wet, 'square', m, at, sd * 15.5, 0.018 * v, { lp: 1300, hold: true, att: 0.02 }); tone(ctx, wet, 'sine', m + 12, at, sd * 15.5, 0.02 * v, { hold: true }); }
    else if (st.pad === 'saw' && (s === 0 || s === 8)) for (const m of chord) tone(ctx, wet, 'sawtooth', m, at, sd * 7.5, 0.024 * v, { lp: 1500, detune: 5, att: 0.02, hold: true, rel: 0.2 });
    else if (st.pad === 'soft' && s === 0) for (const m of chord) tone(ctx, wet, 'triangle', m, at, sd * 16, 0.035 * v, { att: 0.35, hold: true, rel: 0.6 });
    else if (st.pad === 'glass' && s === 0 && bar % 2 === 0) for (const m of [...chord, chord[0] + 12]) tone(ctx, wet, 'sine', m, at, sd * 32, 0.04 * v, { att: 2.2, hold: true, rel: 2.5 });

    // "guitar": distorted power chords on eighths
    if (st.guitar && s % 2 === 0 && !intro) for (const off of [0, 7, 12]) tone(ctx, run.dist, 'sawtooth', chord[0] - 12 + off, at, sd * 1.7, 0.05 * v, { detune: off ? 6 : -6 });

    // lead
    const notes = [chord[0], chord[1], chord[2], chord[0] + 12];
    if (st.lead === 'arp16' && !intro) tone(ctx, wet, st.wave || 'square', notes[ch.arp[s % ch.arp.length]] + 12, at, sd * 0.9, 0.035 * v, { lp: 2600 });
    else if (st.lead === 'pluck8' && s % 2 === 0) tone(ctx, wet, 'triangle', notes[ch.arp[(s / 2) % ch.arp.length]] + 12, at, 0.42, 0.07 * v);
    else if (st.lead === 'melody' && bar % 8 >= 4) {
      const idx = ch.motif[bar % 4][s];
      if (idx !== null) tone(ctx, wet, 'square', scaleNote(ch, deg + idx) + 12, at, sd * 1.8, 0.035 * v, { lp: 2300 });
    } else if (st.lead === 'bell' && s % 2 === 0 && hash(ch.seed, n * 3) < 0.11) {
      const m = chord[Math.floor(hash(ch.seed, n * 5) * 3)] + 24;
      tone(ctx, wet, 'sine', m, at, 2.6, 0.05 * v);
      osc(ctx, wet, 'sine', mtof(m) * 2.76, at, 1.1, 0.012 * v);
    } else if (st.lead === 'stab' && st.stab && st.stab[s] && drums) for (const m of chord) tone(ctx, wet, 'sawtooth', m + 12, at, sd * 0.8, 0.022 * v, { lp: 3200 });

    // surface noise of a record
    if (ch.medium === 'vinyl' && hash(ch.seed ^ 0xa5a5, n) < 0.32) crackle(ctx, dry, at + hash(ch.seed, n + 77) * sd, 0.025 + 0.06 * hash(ch.seed, n + 91));
  }

  // ------------------------------------------------------------------ SynthMedia
  class SynthMedia extends EventTarget {
    /** getContext() → { ctx: AudioContext, output: AudioNode } or null */
    constructor(getContext) {
      super();
      this.getContext = getContext;
      this.src = '';
      this.plan = null;
      this.paused = true;
      this.duration = NaN;
      this.offset = 0;
      this.run = null;
      this.token = 0;
      this.lastTimeupdate = 0;
      this.chains = new WeakMap();
      this.vol = 1;
      this.mute = false;
      this.readyState = 0;
      this.buffered = { length: 0, start: () => 0, end: () => 0 };
    }

    emit(type) {
      this.dispatchEvent(new Event(type));
    }

    get volume() {
      return this.vol;
    }
    set volume(v) {
      this.vol = Math.max(0, Math.min(1, Number(v) || 0));
      this.applyVolume();
    }
    get muted() {
      return this.mute;
    }
    set muted(m) {
      this.mute = !!m;
      this.applyVolume();
    }
    applyVolume() {
      const r = this.run;
      if (!r) return;
      const chain = this.chains.get(r.ctx);
      if (chain) chain.vol.gain.setTargetAtTime(this.mute ? 0 : this.vol, r.ctx.currentTime, 0.02);
    }

    /** Loads a program (no audio data — just the recipe). Fires loadedmetadata synchronously. */
    setSource(src, program) {
      this.stopRun();
      this.paused = true;
      this.src = String(src || '');
      this.plan = program ? prepare(program) : null;
      this.duration = this.plan ? this.plan.duration : NaN;
      this.offset = 0;
      this.readyState = this.plan ? 4 : 0;
      this.emit('emptied');
      if (this.plan) {
        this.emit('durationchange');
        this.emit('loadedmetadata');
      }
    }
    load() {}

    play() {
      if (!this.plan) return Promise.reject(new Error('No demo program loaded'));
      const g = this.getContext ? this.getContext() : null;
      if (!g || !g.ctx) {
        this.emit('error');
        return Promise.reject(new Error('Web Audio is not available in this browser'));
      }
      if (!this.paused) return Promise.resolve();
      if (this.offset >= this.duration - 0.05) this.offset = 0;
      this.paused = false;
      const token = ++this.token;
      this.emit('play');
      // browsers start an AudioContext suspended until a user gesture: resume it first
      const ready = g.ctx.state === 'running' ? Promise.resolve() : g.ctx.resume();
      return Promise.resolve(ready).then(() => {
        if (this.paused || token !== this.token) return;
        this.startRun(g);
        this.emit('playing');
      });
    }

    pause() {
      if (this.paused) return;
      this.offset = this.currentTime;
      this.stopRun();
      this.paused = true;
      this.token++;
      this.emit('timeupdate');
      this.emit('pause');
    }

    get currentTime() {
      const r = this.run;
      if (!r) return this.offset;
      return Math.min(this.duration, r.startOffset + Math.max(0, r.ctx.currentTime - r.startedAt));
    }
    set currentTime(v) {
      if (!this.plan) return;
      const t = Math.max(0, Math.min(this.duration, Number(v) || 0));
      const r = this.run;
      if (r) {
        const g = { ctx: r.ctx, output: r.output };
        this.stopRun();
        this.offset = t;
        this.startRun(g);
      } else {
        this.offset = t;
      }
      this.emit('seeked');
      this.emit('timeupdate');
    }

    chain(ctx, output) {
      let c = this.chains.get(ctx);
      if (!c) {
        const pre = ctx.createGain();
        pre.gain.value = 0.85;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 10;
        comp.ratio.value = 3.5;
        comp.attack.value = 0.004;
        comp.release.value = 0.2;
        const vol = ctx.createGain();
        vol.gain.value = this.mute ? 0 : this.vol;
        pre.connect(comp).connect(vol).connect(output);
        c = { pre, vol };
        this.chains.set(ctx, c);
      }
      return c;
    }

    startRun(g) {
      const ctx = g.ctx;
      const c = this.chain(ctx, g.output);
      c.vol.gain.setValueAtTime(this.mute ? 0 : this.vol, ctx.currentTime);
      const bus = ctx.createGain();
      bus.connect(c.pre);
      // a little room for chords and leads
      const wet = ctx.createGain();
      const verb = ctx.createConvolver();
      verb.buffer = impulse(ctx);
      const verbGain = ctx.createGain();
      verbGain.gain.value = 0.2;
      wet.connect(bus);
      wet.connect(verb).connect(verbGain).connect(bus);
      // distortion for the punk "guitar"
      const dist = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 5);
      dist.curve = curve;
      const tame = ctx.createBiquadFilter();
      tame.type = 'lowpass';
      tame.frequency.value = 3200;
      const distGain = ctx.createGain();
      distGain.gain.value = 0.55;
      dist.connect(tame).connect(distGain).connect(bus);

      const run = { ctx, output: g.output, bus, wet, dist, startedAt: ctx.currentTime + 0.06, startOffset: this.offset, cursor: this.firstStep(this.offset), timer: 0 };
      this.run = run;
      const tick = () => this.tick(run);
      run.timer = setInterval(tick, 40);
      tick();
    }

    stopRun() {
      const r = this.run;
      if (!r) return;
      this.run = null;
      clearInterval(r.timer);
      const t = r.ctx.currentTime;
      try {
        r.bus.gain.cancelScheduledValues(t);
        r.bus.gain.setValueAtTime(r.bus.gain.value, t);
        r.bus.gain.linearRampToValueAtTime(0, t + 0.04);
      } catch (e) {
        /* context already closed */
      }
      setTimeout(() => {
        try {
          r.bus.disconnect();
        } catch (e) {
          /* already disconnected */
        }
      }, 150);
    }

    chapterAt(t) {
      const list = this.plan.chapters;
      let found = list[0];
      for (const ch of list) if (ch.start <= t + 1e-6) found = ch;
      return found;
    }

    firstStep(t) {
      const ch = this.chapterAt(t);
      const n = Math.max(0, Math.ceil((t - ch.start) / ch.stepDur - 1e-6));
      return Math.min(ch.end, ch.start + n * ch.stepDur);
    }

    tick(run) {
      if (this.run !== run) return;
      const now = run.ctx.currentTime;
      const songNow = run.startOffset + (now - run.startedAt);
      if (songNow >= this.duration - 0.01) {
        this.finish();
        return;
      }
      const hidden = typeof document !== 'undefined' && document.hidden;
      const horizon = songNow + (hidden ? 1.5 : 0.3);
      let guard = 0;
      while (run.cursor < horizon && run.cursor < this.duration && guard++ < 512) {
        const ch = this.chapterAt(run.cursor);
        const n = Math.round((run.cursor - ch.start) / ch.stepDur);
        const when = run.startedAt + (run.cursor - run.startOffset);
        if (when >= now - 0.005) playStep(run, ch, n, Math.max(when, now));
        let next = ch.start + (n + 1) * ch.stepDur;
        if (next >= ch.end - 1e-6) next = ch.end; // the next track starts on its own grid
        if (next <= run.cursor) next = run.cursor + ch.stepDur;
        run.cursor = next;
      }
      if (now - this.lastTimeupdate > 0.25) {
        this.lastTimeupdate = now;
        this.emit('timeupdate');
      }
    }

    finish() {
      this.offset = this.duration;
      this.stopRun();
      this.paused = true;
      this.token++;
      this.emit('timeupdate');
      this.emit('pause');
      this.emit('ended');
    }
  }

  // ------------------------------------------------------------------ MediaDeck
  /** One media interface over an <audio> element (files) and a SynthMedia (demo recipes). */
  class MediaDeck extends EventTarget {
    constructor(el, synth) {
      super();
      this.el = el;
      this.synth = synth;
      this.active = el;
      for (const type of EVENTS) {
        el.addEventListener(type, () => this.active === el && this.dispatchEvent(new Event(type)));
        synth.addEventListener(type, () => this.active === synth && this.dispatchEvent(new Event(type)));
      }
    }
    /** `program` given → the synthesiser plays it; otherwise `src` is a real audio URL. */
    setSource(src, program) {
      if (program) {
        const wasEl = this.active === this.el;
        this.active = this.synth;
        if (wasEl && !this.el.paused) this.el.pause();
        this.synth.setSource(src, program);
      } else {
        const wasSynth = this.active === this.synth;
        this.active = this.el;
        if (wasSynth) this.synth.pause();
        this.el.src = src;
      }
    }
    get src() {
      return this.active === this.synth ? this.synth.src : this.el.src;
    }
    get isSynth() {
      return this.active === this.synth;
    }
    load() {
      if (this.active === this.el) this.el.load();
    }
    play() {
      return this.active.play();
    }
    pause() {
      this.active.pause();
    }
    get paused() {
      return this.active.paused;
    }
    get currentTime() {
      return this.active.currentTime;
    }
    set currentTime(v) {
      this.active.currentTime = v;
    }
    get duration() {
      return this.active.duration;
    }
    get buffered() {
      return this.active.buffered;
    }
    get volume() {
      return this.el.volume;
    }
    set volume(v) {
      this.el.volume = v;
      this.synth.volume = v;
    }
    get muted() {
      return this.el.muted;
    }
    set muted(m) {
      this.el.muted = m;
      this.synth.muted = m;
    }
  }

  return { SynthMedia, MediaDeck, STYLES: Object.keys(STYLES) };
}

const runtime = synthRuntime();
export const SynthMedia = runtime.SynthMedia;
export const MediaDeck = runtime.MediaDeck;
export const SYNTH_STYLES = runtime.STYLES;

/** Synth recipe for a player queue item ({ synth, fileDuration, chapters }). */
export function synthProgram(item) {
  if (!item?.synth) return null;
  const duration = Number(item.fileDuration) || 0;
  const chapters = item.chapters?.length ? item.chapters.map((c) => ({ start: c.start, end: c.end ?? duration })) : [{ start: 0, end: duration }];
  return { style: item.synth.style, seed: item.synth.seed, medium: item.synth.medium, duration, chapters };
}
