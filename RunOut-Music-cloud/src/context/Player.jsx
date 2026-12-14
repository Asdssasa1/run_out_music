import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { chaptersFor } from '../lib/format.js';
import { MediaDeck, SynthMedia, synthProgram } from '../lib/synth.js';

/**
 * Global audio player. One persistent media deck lives here, so playback continues while
 * navigating, reading the booklet or editing. The deck holds an <audio> element for files a
 * visitor uploaded and a Web Audio synthesiser for the demo recordings (no audio files).
 *
 * Queue items are either a whole track, or a chapter of a single-file section
 * (same src, start/end offsets) — chapters play back-to-back without reloading.
 */
const StateCtx = createContext(null);
const TimeCtx = createContext(0);

export function buildQueue(release) {
  const items = [];
  const base = {
    releaseId: release.id,
    artist: release.artist,
    album: release.title,
    coverUrl: release.coverUrl,
    format: release.format,
  };
  for (const s of release.sections || []) {
    if (s.audio?.url) {
      const chapters = chaptersFor(s);
      if (!s.tracks.length) {
        items.push({ ...base, key: `s:${s.id}`, sectionId: s.id, trackId: null, title: s.name, position: '', src: s.audio.url, synth: s.audio.synth || null, start: 0, end: null, fileDuration: s.audio.duration, chapters: [] });
      }
      s.tracks.forEach((t, i) => {
        // a track with its own file wins over the side recording
        if (t.audio?.url) {
          items.push({ ...base, key: `t:${t.id}`, sectionId: s.id, trackId: t.id, title: t.title, position: t.position, src: t.audio.url, synth: t.audio.synth || null, start: 0, end: null, fileDuration: t.audio.duration, chapters: [] });
        } else {
          const c = chapters[i];
          items.push({
            ...base,
            key: `t:${t.id}`,
            sectionId: s.id,
            trackId: t.id,
            title: t.title,
            position: t.position,
            src: s.audio.url,
            synth: s.audio.synth || null,
            start: c.start,
            end: i < chapters.length - 1 ? c.end : null,
            fileDuration: s.audio.duration,
            chapters,
            sectionName: s.name,
          });
        }
      });
    } else {
      for (const t of s.tracks) {
        if (t.audio?.url) {
          items.push({ ...base, key: `t:${t.id}`, sectionId: s.id, trackId: t.id, title: t.title, position: t.position, src: t.audio.url, synth: t.audio.synth || null, start: 0, end: null, fileDuration: t.audio.duration, chapters: [] });
        }
      }
    }
  }
  return items;
}

const absolute = (src) => new URL(src, window.location.href).href;

export function PlayerProvider({ children }) {
  /** the media deck (<audio> element + synthesiser behind one interface) */
  const audioRef = useRef(null);
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(() => Number(localStorage.getItem('runout.volume') ?? 0.9));
  const [muted, setMuted] = useState(false);
  const pendingSeek = useRef(null);
  const graph = useRef(null);
  const stateRef = useRef({ queue: [], index: -1 });
  stateRef.current = { queue, index };

  const current = index >= 0 ? queue[index] : null;

  // one AudioContext for everything: <audio> element → analyser, synthesiser → analyser.
  // Created lazily on the first Play click (browsers only allow audio after a user gesture).
  const ensureGraph = useCallback(() => {
    if (graph.current || !audioRef.current) return graph.current;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.75;
      analyser.connect(ctx.destination);
      try {
        ctx.createMediaElementSource(audioRef.current.el).connect(analyser);
      } catch {
        // the element still plays on its own, only without the level meter
      }
      graph.current = { ctx, analyser, buf: new Uint8Array(analyser.fftSize), freq: new Uint8Array(analyser.frequencyBinCount) };
    } catch {
      graph.current = { failed: true };
    }
    return graph.current;
  }, []);

  /** Unlocks Web Audio (autoplay policy): must run inside the Play click. */
  const unlockAudio = useCallback(async () => {
    const g = ensureGraph();
    if (g?.ctx && g.ctx.state !== 'running') {
      try {
        await g.ctx.resume();
      } catch {
        // resume() can reject while the tab is hidden; the next click tries again
      }
    }
  }, [ensureGraph]);

  if (!audioRef.current) {
    const el = new Audio();
    el.preload = 'metadata';
    const synth = new SynthMedia(() => {
      const g = ensureGraph();
      return g?.ctx ? { ctx: g.ctx, output: g.analyser } : null;
    });
    audioRef.current = new MediaDeck(el, synth);
  }

  /** 0..1 loudness of the current music (polled by visualisers) */
  const getLevel = useCallback(() => {
    const g = graph.current;
    if (!g?.analyser || !audioRef.current || audioRef.current.paused) return 0;
    g.analyser.getByteTimeDomainData(g.buf);
    let sum = 0;
    for (let i = 0; i < g.buf.length; i++) {
      const v = (g.buf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / g.buf.length) * 2.6);
  }, []);

  const getSpectrum = useCallback(() => {
    const g = graph.current;
    if (!g?.analyser) return null;
    g.analyser.getByteFrequencyData(g.freq);
    return g.freq;
  }, []);

  const loadAndPlay = useCallback(
    async (q, i) => {
      const a = audioRef.current;
      const item = q[i];
      if (!a || !item) return;
      const unlocked = unlockAudio(); // started inside the click, awaited below
      setIndex(i);
      if (a.src !== absolute(item.src)) {
        pendingSeek.current = item.start || 0;
        a.setSource(item.src, synthProgram(item));
        a.load();
      } else {
        a.currentTime = item.start || 0;
      }
      const started = a.play();
      await unlocked;
      await started?.catch?.(() => {});
    },
    [unlockAudio],
  );

  const playRelease = useCallback(
    (release, trackId) => {
      const q = buildQueue(release);
      if (!q.length) return false;
      const i = trackId ? Math.max(0, q.findIndex((x) => x.trackId === trackId)) : 0;
      setQueue(q);
      loadAndPlay(q, i);
      return true;
    },
    [loadAndPlay],
  );

  /** Re-sync the queue after the release was edited (keeps playback running). */
  const refreshRelease = useCallback((release) => {
    const { queue: q, index: i } = stateRef.current;
    if (!q.length || q[0].releaseId !== release.id) return;
    const nq = buildQueue(release);
    const key = q[i]?.key;
    setQueue(nq);
    setIndex(Math.max(0, nq.findIndex((x) => x.key === key)));
  }, []);

  const toggle = useCallback(async () => {
    const a = audioRef.current;
    if (!a || !stateRef.current.queue.length) return;
    if (!a.paused) {
      a.pause();
      return;
    }
    const unlocked = unlockAudio();
    const started = a.play();
    await unlocked; // await audioContext.resume() on the first click
    await started?.catch?.(() => {});
  }, [unlockAudio]);

  const next = useCallback(() => {
    const { queue: q, index: i } = stateRef.current;
    if (i < q.length - 1) loadAndPlay(q, i + 1);
  }, [loadAndPlay]);

  const prev = useCallback(() => {
    const { queue: q, index: i } = stateRef.current;
    const a = audioRef.current;
    if (!a || i < 0) return;
    if (a.currentTime - (q[i].start || 0) > 3 || i === 0) a.currentTime = q[i].start || 0;
    else loadAndPlay(q, i - 1);
  }, [loadAndPlay]);

  /** Seek within the current file (seconds, file timeline). */
  const seek = useCallback((t) => {
    const a = audioRef.current;
    if (a && Number.isFinite(t)) a.currentTime = Math.max(0, t);
  }, []);

  const setVolume = useCallback((v) => {
    setVolumeState(v);
    localStorage.setItem('runout.volume', String(v));
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  // follow the playhead: chapter changes, chapter end → next chapter/file
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    let raf = 0;
    const tick = () => {
      const { queue: q, index: i } = stateRef.current;
      const item = q[i];
      const t = a.currentTime;
      setTime(t);
      if (item && item.chapters?.length && item.src) {
        // which chapter of this file holds the playhead?
        const j = q.findIndex((x) => x.src === item.src && t >= x.start - 0.05 && (x.end === null || t < x.end - 0.05));
        if (j >= 0 && j !== i) setIndex(j);
      } else if (item && item.end !== null && t >= item.end) {
        if (i < q.length - 1) loadAndPlay(q, i + 1);
        else a.pause();
      }
      if (!a.paused) raf = requestAnimationFrame(tick);
    };
    const onPlay = () => {
      setPlaying(true);
      raf = requestAnimationFrame(tick);
    };
    const onPause = () => {
      setPlaying(false);
      cancelAnimationFrame(raf);
      tick();
    };
    const onMeta = () => {
      setDuration(a.duration || 0);
      if (pendingSeek.current !== null) {
        a.currentTime = pendingSeek.current;
        pendingSeek.current = null;
      }
    };
    const onEnded = () => {
      const { queue: q, index: i } = stateRef.current;
      // jump past remaining chapters of the same file
      let n = i + 1;
      while (n < q.length && q[n].src === q[i].src && q[i].chapters?.length) n++;
      if (n < q.length) loadAndPlay(q, n);
      else setPlaying(false);
    };
    const onSeeked = () => tick();
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('ended', onEnded);
    a.addEventListener('seeked', onSeeked);
    return () => {
      cancelAnimationFrame(raf);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('ended', onEnded);
      a.removeEventListener('seeked', onSeeked);
    };
  }, [loadAndPlay]);

  // space = play/pause (when not typing)
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select', 'button'].includes(tag) || e.target.isContentEditable) return;
      if (!stateRef.current.queue.length) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  const state = useMemo(
    () => ({
      queue,
      index,
      current,
      playing,
      duration,
      volume,
      muted,
      playRelease,
      refreshRelease,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      setMuted,
      getLevel,
      getSpectrum,
      audioRef,
    }),
    [queue, index, current, playing, duration, volume, muted, playRelease, refreshRelease, toggle, next, prev, seek, setVolume, getLevel, getSpectrum],
  );

  return (
    <StateCtx.Provider value={state}>
      <TimeCtx.Provider value={time}>{children}</TimeCtx.Provider>
    </StateCtx.Provider>
  );
}

export const usePlayer = () => useContext(StateCtx);
export const usePlayerTime = () => useContext(TimeCtx);
