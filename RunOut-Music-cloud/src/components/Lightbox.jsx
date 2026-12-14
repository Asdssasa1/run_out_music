import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { cx } from '../lib/format.js';

const MIN = 1;
const MAX = 8;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Full-screen booklet viewer: wheel / pinch zoom around the cursor, drag to pan,
 * double-click to toggle zoom, ←/→ to flip pages. Leaves the player bar visible
 * so you can read the booklet while the album keeps playing.
 */
export default function Lightbox({ scans, index, onIndex, onClose }) {
  const t = useT();
  const stageRef = useRef(null);
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const scan = scans[index];

  useEffect(() => setView({ s: 1, x: 0, y: 0 }), [index]);

  const zoomAt = useCallback((factor, cx0 = 0, cy0 = 0) => {
    setView((v) => {
      const s = clamp(v.s * factor, MIN, MAX);
      const k = s / v.s;
      if (s === 1) return { s: 1, x: 0, y: 0 };
      return { s, x: cx0 - (cx0 - v.x) * k, y: cy0 - (cy0 - v.y) * k };
    });
  }, []);

  // cursor position relative to the stage centre
  const rel = (e) => {
    const r = stageRef.current.getBoundingClientRect();
    return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onIndex((index + 1) % scans.length);
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + scans.length) % scans.length);
      else if (e.key === '+' || e.key === '=') zoomAt(1.4);
      else if (e.key === '-') zoomAt(1 / 1.4);
      else if (e.key === '0') setView({ s: 1, x: 0, y: 0 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, scans.length, onIndex, onClose, zoomAt]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const [x, y] = rel(e);
      zoomAt(Math.exp(-e.deltaY * 0.0018), x, y);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y) };
    } else {
      gesture.current = { type: 'pan', x: e.clientX, y: e.clientY, moved: false };
    }
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.type === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const r = stageRef.current.getBoundingClientRect();
      zoomAt(dist / g.dist, (a.x + b.x) / 2 - r.left - r.width / 2, (a.y + b.y) / 2 - r.top - r.height / 2);
      g.dist = dist;
    } else if (g.type === 'pan') {
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) g.moved = true;
      g.x = e.clientX;
      g.y = e.clientY;
      setView((v) => (v.s > 1 ? { ...v, x: v.x + dx, y: v.y + dy } : v));
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2 && gesture.current?.type === 'pinch') gesture.current = null;
    if (!pointers.current.size) gesture.current = null;
  };

  if (!scan) return null;

  return createPortal(
    <div className="fixed inset-x-0 top-0 bottom-[76px] z-[45] bg-black/95 flex flex-col animate-fade-in text-white select-none">
      <div className="flex items-center gap-3 px-4 h-14 shrink-0 border-b border-white/10">
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">
            {t(`scan.type.${scan.type}`)}
            {scan.caption && <span className="text-white/60"> — {scan.caption}</span>}
          </div>
          <div className="text-[11px] text-white/45 font-mono">
            {index + 1} / {scans.length} · {Math.round(view.s * 100)}%
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button className="icon-btn text-white/70 hover:text-white hover:bg-white/10" onClick={() => zoomAt(1 / 1.4)} title={t('lb.zoomOut')}>
            <ZoomOut className="w-4 h-4" />
          </button>
          <button className="icon-btn text-white/70 hover:text-white hover:bg-white/10" onClick={() => zoomAt(1.4)} title={t('lb.zoomIn')}>
            <ZoomIn className="w-4 h-4" />
          </button>
          <button className="icon-btn text-white/70 hover:text-white hover:bg-white/10" onClick={() => setView({ s: 1, x: 0, y: 0 })} title={t('lb.reset')}>
            <Maximize2 className="w-4 h-4" />
          </button>
          <a className="icon-btn text-white/70 hover:text-white hover:bg-white/10" href={scan.url} target="_blank" rel="noreferrer" title={t('lb.original')}>
            <ExternalLink className="w-4 h-4" />
          </a>
          <button className="icon-btn text-white/70 hover:text-white hover:bg-white/10 ml-2" onClick={onClose} title={t('common.close')}>
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className={cx('relative flex-1 overflow-hidden touch-none', view.s > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const [x, y] = rel(e);
          if (view.s > 1) setView({ s: 1, x: 0, y: 0 });
          else zoomAt(2.5, x, y);
        }}
      >
        <img
          src={scan.url}
          alt={scan.caption || scan.type}
          draggable={false}
          className="absolute inset-0 m-auto max-w-[calc(100%-2rem)] max-h-[calc(100%-2rem)] object-contain will-change-transform"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: gesture.current ? 'none' : 'transform 120ms ease-out' }}
        />
        {scans.length > 1 && (
          <>
            <button
              className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onIndex((index - 1 + scans.length) % scans.length)}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onIndex((index + 1) % scans.length)}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {scans.length > 1 && (
        <div className="shrink-0 flex gap-2 px-4 py-2.5 overflow-x-auto border-t border-white/10 justify-center">
          {scans.map((s, i) => (
            <button
              key={s.id}
              onClick={() => onIndex(i)}
              className={cx('w-12 h-12 shrink-0 rounded-md overflow-hidden ring-2 transition', i === index ? 'ring-accent' : 'ring-transparent opacity-50 hover:opacity-100')}
            >
              <img src={s.url} alt="" className="w-full h-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
