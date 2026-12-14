import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Building2, CassetteTape, Check, Disc3, Factory, Loader2, MapPin, Radio, Tag, User, Users, X } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { cx, entityLink } from '../lib/format.js';

// ---------- preservation status ----------
const STATUS_STYLE = {
  red: { dot: 'bg-risk', pill: 'bg-risk/12 text-risk border-risk/30', ring: 'ring-risk/40' },
  yellow: { dot: 'bg-work', pill: 'bg-work/12 text-work border-work/30', ring: 'ring-work/40' },
  green: { dot: 'bg-safe', pill: 'bg-safe/12 text-safe border-safe/30', ring: 'ring-safe/40' },
};

/**
 * Status glyph with a shape as well as a colour (colour-blind safe):
 * red = empty ring (nothing digital yet), yellow = half filled, green = full.
 */
export function StatusDot({ status, className = '', pulse = false, size = 10 }) {
  const color = status === 'red' ? 'rgb(var(--risk))' : status === 'yellow' ? 'rgb(var(--work))' : status === 'green' ? 'rgb(var(--safe))' : 'rgb(var(--faint))';
  return (
    <span className={cx('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      {pulse && status === 'red' && <span className="absolute inset-0 rounded-full animate-ping opacity-50" style={{ background: color }} />}
      <svg viewBox="0 0 10 10" width={size} height={size} className="relative" aria-hidden>
        {status === 'red' && <circle cx="5" cy="5" r="3.6" fill="none" stroke={color} strokeWidth="2" />}
        {status === 'yellow' && (
          <>
            <circle cx="5" cy="5" r="4" fill="none" stroke={color} strokeWidth="1.4" />
            <path d="M5 1 A4 4 0 0 0 5 9 Z" fill={color} />
          </>
        )}
        {status !== 'red' && status !== 'yellow' && <circle cx="5" cy="5" r="4.5" fill={color} />}
      </svg>
    </span>
  );
}

export function StatusPill({ status, className = '' }) {
  const t = useT();
  return (
    <span
      title={t(`status.${status}.hint`)}
      className={cx('inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border text-[11px] font-semibold uppercase tracking-wide', STATUS_STYLE[status]?.pill, className)}
    >
      <StatusDot status={status} />
      {t(`status.${status}`)}
    </span>
  );
}

export function Checklist({ checklist = [] }) {
  const t = useT();
  return (
    <ul className="space-y-1.5">
      {checklist.map((c) => (
        <li key={c.key} className="flex items-center gap-2 text-xs">
          <span className={cx('w-4 h-4 rounded-full flex items-center justify-center shrink-0', c.ok ? 'bg-safe/15 text-safe' : 'bg-raised text-faint border border-line')}>
            {c.ok ? <Check className="w-3 h-3" /> : null}
          </span>
          <span className={c.ok ? 'text-dim' : 'text-ink'}>{t(`check.${c.key}`)}</span>
          {c.detail && !c.ok && <span className="ml-auto font-mono text-[10px] text-faint">{c.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

// ---------- media formats ----------
export function FormatIcon({ format, className = 'w-4 h-4' }) {
  if (/cassette/i.test(format)) return <CassetteTape className={className} />;
  if (/reel/i.test(format)) return <Radio className={className} />;
  return <Disc3 className={className} />;
}

/** Artwork or a generated placeholder (cassette / vinyl / CD) for releases without scans. */
export function Cover({ release, className = '', rounded = 'rounded-lg', onClick }) {
  if (release?.coverUrl) {
    return (
      <div className={cx('relative overflow-hidden bg-raised', rounded, className)} onClick={onClick}>
        <img src={release.coverUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      </div>
    );
  }
  return (
    <div className={cx('relative overflow-hidden bg-surface border border-line', rounded, className)} onClick={onClick}>
      <PlaceholderArt format={release?.format} seed={`${release?.artist}${release?.title}`} />
      <div className="absolute inset-x-0 bottom-0 p-[8%] bg-gradient-to-t from-black/70 to-transparent">
        <div className="text-[clamp(8px,6cqw,14px)] font-semibold text-white/90 truncate">{release?.artist}</div>
        <div className="text-[clamp(7px,5cqw,12px)] text-white/60 truncate">{release?.title}</div>
      </div>
    </div>
  );
}

function hash(s) {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

function PlaceholderArt({ format, seed }) {
  const hue = hash(seed) % 360;
  if (/cassette/i.test(format)) {
    return (
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
        <rect width="100" height="100" fill={`hsl(${hue} 18% 12%)`} />
        <rect x="12" y="26" width="76" height="48" rx="4" fill="#1c1c22" stroke="#3a3a44" />
        <rect x="18" y="31" width="64" height="20" rx="2" fill={`hsl(${hue} 45% 72%)`} opacity=".85" />
        <rect x="32" y="54" width="36" height="12" rx="6" fill="#0c0c10" />
        <circle cx="40" cy="60" r="4.2" fill="none" stroke="#777" strokeWidth="1.4" />
        <circle cx="60" cy="60" r="4.2" fill="none" stroke="#777" strokeWidth="1.4" />
      </svg>
    );
  }
  if (/vinyl/i.test(format)) {
    return (
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
        <rect width="100" height="100" fill={`hsl(${hue} 20% 11%)`} />
        <circle cx="50" cy="50" r="40" fill="#0b0b0e" />
        {[36, 32, 28, 24].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#25252b" strokeWidth=".6" />
        ))}
        <circle cx="50" cy="50" r="14" fill={`hsl(${hue} 55% 55%)`} />
        <circle cx="50" cy="50" r="1.8" fill="#0b0b0e" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
      <defs>
        <linearGradient id={`cdg${hue}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 70% 70%)`} stopOpacity=".35" />
          <stop offset=".5" stopColor={`hsl(${(hue + 120) % 360} 70% 70%)`} stopOpacity=".25" />
          <stop offset="1" stopColor={`hsl(${(hue + 240) % 360} 70% 70%)`} stopOpacity=".35" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`hsl(${hue} 15% 11%)`} />
      <circle cx="50" cy="50" r="38" fill="#c9c9cf" opacity=".18" />
      <circle cx="50" cy="50" r="38" fill={`url(#cdg${hue})`} />
      <circle cx="50" cy="50" r="12" fill={`hsl(${hue} 15% 11%)`} stroke="#ffffff22" />
      <circle cx="50" cy="50" r="5" fill="#0b0b0e" />
    </svg>
  );
}

// ---------- scene graph links ----------
const ENTITY_ICON = { artist: Users, person: User, studio: Building2, label: Tag, city: MapPin, plant: Factory };

export function EntityChip({ type, name, role, className = '' }) {
  const t = useT();
  const Icon = ENTITY_ICON[type] || Tag;
  if (!name) return null;
  const typeLabel = t(`role.${type}`) !== `role.${type}` ? t(`role.${type}`) : type;
  return (
    <Link to={entityLink(type, name)} className={cx('chip', className)} title={role ? `${typeLabel} · ${role}` : typeLabel}>
      <Icon className="w-3.5 h-3.5 opacity-70" />
      <span className="truncate max-w-[16rem]">{name}</span>
      {role && <span className="text-faint">· {role}</span>}
    </Link>
  );
}

/** Inline clickable entity (for use in sentences / meta lines). */
export function EntityLink({ type, name, className = '' }) {
  if (!name) return null;
  return (
    <Link to={entityLink(type, name)} className={cx('hover:text-accent underline-offset-4 hover:underline decoration-accent/50', className)}>
      {name}
    </Link>
  );
}

// ---------- layout helpers ----------
export function Modal({ open, onClose, title, icon: Icon, children, footer, wide = false, size }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const width = size || (wide ? 'max-w-4xl' : 'max-w-xl');
  // portal: animated page wrappers create their own stacking/containing block
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto" onMouseDown={onClose}>
      <div className={cx('card w-full shadow-2xl animate-pop-in flex flex-col max-h-[calc(100vh-3rem)]', width)} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-5 h-14 border-b border-line shrink-0">
          {Icon && <Icon className="w-5 h-5 text-accent" />}
          <h2 className="font-semibold text-[15px] truncate">{title}</h2>
          <button className="icon-btn ml-auto -mr-2" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3.5 border-t border-line flex items-center gap-2 justify-end shrink-0 bg-surface/50 rounded-b-xl">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Field({ label, hint, children, className = '', as: Tag = 'label' }) {
  return (
    <Tag className={cx('block', className)}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {hint && <span className="block text-[11px] text-faint mt-1">{hint}</span>}
    </Tag>
  );
}

export function Spinner({ className = 'w-4 h-4' }) {
  return <Loader2 className={cx('animate-spin', className)} />;
}

export function Empty({ icon: Icon, children, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-3 py-14 px-6 border border-dashed border-line rounded-xl grain">
      {Icon && <Icon className="w-8 h-8 text-faint" />}
      <p className="text-sm text-dim max-w-md">{children}</p>
      {action}
    </div>
  );
}

export function ProgressBar({ value, className = '' }) {
  return (
    <div className={cx('h-1.5 rounded-full bg-raised overflow-hidden', className)}>
      <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${Math.round((value || 0) * 100)}%` }} />
    </div>
  );
}

export function Collapsible({ title, icon: Icon, children, defaultOpen = false, right }) {
  return (
    <details className="group panel overflow-hidden" open={defaultOpen}>
      <summary className="flex items-center gap-2.5 px-4 h-12 cursor-pointer select-none list-none hover:bg-raised/50 [&::-webkit-details-marker]:hidden">
        {Icon && <Icon className="w-4 h-4 text-accent" />}
        <span className="text-sm font-medium">{title}</span>
        <span className="ml-auto flex items-center gap-2">
          {right}
          <svg className="w-4 h-4 text-faint transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </summary>
      <div className="px-4 pb-4 pt-1">{children}</div>
    </details>
  );
}
