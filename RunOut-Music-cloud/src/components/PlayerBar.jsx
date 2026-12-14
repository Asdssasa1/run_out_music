import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Headphones, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { usePlayer, usePlayerTime } from '../context/Player.jsx';
import { useT } from '../context/Settings.jsx';
import { fmtDur } from '../lib/format.js';
import { Cover } from './ui.jsx';

/** Seek bar over the whole file with clickable chapter marks (single-file sides). */
function SeekBar() {
  const { current, duration, seek, queue, index } = usePlayer();
  const time = usePlayerTime();
  const barRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [drag, setDrag] = useState(null);
  const total = duration || current?.fileDuration || 0;
  const chapters = current?.chapters || [];
  const shown = drag ?? time;

  const posToTime = (clientX) => {
    const r = barRef.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * total;
  };

  const onDown = (e) => {
    if (!total) return;
    e.preventDefault();
    const tt = posToTime(e.clientX);
    setDrag(tt);
    const move = (ev) => setDrag(posToTime(ev.clientX));
    const up = (ev) => {
      seek(posToTime(ev.clientX));
      setDrag(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const active = chapters.length ? queue[index] : null;
  const chapterIdx = chapters.findIndex((c) => c.trackId === active?.trackId);

  return (
    <div className="flex items-center gap-3 w-full">
      <span className="font-mono text-[11px] text-faint tabular-nums w-11 text-right">{fmtDur(shown)}</span>
      <div
        ref={barRef}
        className="relative flex-1 h-5 flex items-center cursor-pointer group touch-none"
        onPointerDown={onDown}
        onPointerMove={(e) => total && setHover({ x: e.nativeEvent.offsetX, t: posToTime(e.clientX) })}
        onPointerLeave={() => setHover(null)}
      >
        <div className="relative w-full h-1.5 group-hover:h-2 transition-all rounded-full bg-raised overflow-hidden">
          {active && chapterIdx >= 0 && total > 0 && (
            <div
              className="absolute inset-y-0 bg-accent/20"
              style={{ left: `${(chapters[chapterIdx].start / total) * 100}%`, width: `${((chapters[chapterIdx].end - chapters[chapterIdx].start) / total) * 100}%` }}
            />
          )}
          <div className="absolute inset-y-0 left-0 bg-accent rounded-full" style={{ width: total ? `${(shown / total) * 100}%` : 0 }} />
        </div>
        {total > 0 &&
          chapters.map((c, i) =>
            i === 0 ? null : (
              <button
                key={c.trackId}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1 h-3.5 rounded-sm bg-ink/70 hover:bg-accent hover:h-4 transition-all"
                style={{ left: `${(c.start / total) * 100}%` }}
                title={`${c.position ? `${c.position} · ` : ''}${c.title} — ${fmtDur(c.start)}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  seek(c.start + 0.01);
                }}
              />
            ),
          )}
        {hover && (
          <div className="absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 rounded bg-raised border border-line font-mono text-[10px] pointer-events-none" style={{ left: hover.x }}>
            {fmtDur(hover.t)}
          </div>
        )}
      </div>
      <span className="font-mono text-[11px] text-faint tabular-nums w-11">{fmtDur(total)}</span>
    </div>
  );
}

/** Tiny spectrum analyser drawn on a canvas (no React re-renders). */
function Meter() {
  const { getSpectrum, playing } = usePlayer();
  const canvasRef = useRef(null);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return undefined;
    const ctx = c.getContext('2d');
    const accent = () => `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().split(' ').join(',')})`;
    let raf = 0;
    let color = accent();
    let frame = 0;
    const bars = 14;
    const draw = () => {
      if (++frame % 60 === 0) color = accent();
      ctx.clearRect(0, 0, c.width, c.height);
      const spec = playing ? getSpectrum() : null;
      for (let i = 0; i < bars; i++) {
        let v = 0.06;
        if (spec) {
          const from = Math.floor(Math.pow(i / bars, 1.8) * spec.length * 0.7);
          const to = Math.max(from + 1, Math.floor(Math.pow((i + 1) / bars, 1.8) * spec.length * 0.7));
          let s = 0;
          for (let j = from; j < to; j++) s += spec[j];
          v = Math.max(0.06, s / (to - from) / 255);
        }
        const h = Math.max(2, v * c.height);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.35 + v * 0.65;
        ctx.fillRect(i * (c.width / bars) + 1, c.height - h, c.width / bars - 2, h);
      }
      if (playing) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [playing, getSpectrum]);
  return <canvas ref={canvasRef} width={70} height={22} className="hidden lg:block opacity-90" aria-hidden />;
}

export default function PlayerBar() {
  const t = useT();
  const { current, playing, toggle, next, prev, queue, index, volume, setVolume, muted, setMuted } = usePlayer();

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 h-[76px] border-t border-line bg-surface/95 backdrop-blur-md">
      <div className="h-full max-w-[1600px] mx-auto px-4 flex items-center gap-4">
        {/* now playing */}
        <div className="flex items-center gap-3 w-64 xl:w-80 min-w-0">
          {current ? (
            <>
              <Link to={`/release/${current.releaseId}`} className="shrink-0">
                <Cover release={{ coverUrl: current.coverUrl, format: current.format, artist: current.artist, title: current.album }} className="w-12 h-12" rounded="rounded-md" />
              </Link>
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">
                  {current.position && <span className="font-mono text-[11px] text-accent mr-1.5">{current.position}</span>}
                  {current.title || '—'}
                </div>
                <Link to={`/release/${current.releaseId}`} className="block text-xs text-dim truncate hover:text-ink">
                  {current.artist} — {current.album} · <span className="font-mono text-[10px]">{current.releaseId}</span>
                </Link>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2.5 text-xs text-faint">
              <Headphones className="w-5 h-5" />
              <span className="leading-tight">{t('pl.nothing')}</span>
            </div>
          )}
        </div>

        {/* transport + seek */}
        <div className="flex-1 flex flex-col items-center justify-center gap-0.5 min-w-0">
          <div className="flex items-center gap-1">
            <button className="icon-btn w-8 h-8" onClick={prev} disabled={!current} title={t('pl.prev')}>
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              className="w-9 h-9 rounded-full bg-accent text-accent-ink flex items-center justify-center hover:scale-105 active:scale-95 transition disabled:opacity-40"
              onClick={toggle}
              disabled={!current}
              title={playing ? t('pl.pause') : t('pl.play')}
            >
              {playing ? <Pause className="w-4 h-4" fill="currentColor" /> : <Play className="w-4 h-4 ml-0.5" fill="currentColor" />}
            </button>
            <button className="icon-btn w-8 h-8" onClick={next} disabled={!current || index >= queue.length - 1} title={t('pl.next')}>
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
          <div className="w-full max-w-2xl">
            <SeekBar />
          </div>
        </div>

        {/* volume + meter */}
        <div className="hidden md:flex items-center gap-3 w-56 justify-end">
          <Meter />
          <button className="icon-btn w-8 h-8" onClick={() => setMuted(!muted)} title={t('pl.mute')}>
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume} onChange={(e) => { setMuted(false); setVolume(Number(e.target.value)); }} className="w-24" aria-label="Volume" />
        </div>
      </div>
    </div>
  );
}
