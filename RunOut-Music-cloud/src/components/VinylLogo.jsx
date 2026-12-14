import { useEffect, useMemo, useRef, useState } from 'react';
import { useArchive } from '../context/Archive.jsx';
import { usePlayer } from '../context/Player.jsx';
import { useSettings } from '../context/Settings.jsx';
import { FACTS } from '../lib/i18n.js';
import { playNeedleDrop, playNeedleLift, playSpeedSwitch } from '../lib/vinylSound.js';

const RPM_33 = 100 / 3;
const degPerSec = (rpm) => (rpm * 360) / 60;

/** Detailed SVG record: grooves, run-out area, accent label, spindle; fixed light reflection. */
export function VinylSvg({ size = 44, discRef, glowRef, armRef, showArm = true }) {
  const grooves = useMemo(() => Array.from({ length: 13 }, (_, i) => 46.5 - i * 1.55), []);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="overflow-visible">
      <defs>
        <radialGradient id="rom-disc" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1b1b20" />
          <stop offset="70%" stopColor="#0d0d10" />
          <stop offset="100%" stopColor="#050507" />
        </radialGradient>
        <linearGradient id="rom-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="55%" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="rom-label" cx="42%" cy="38%" r="70%">
          <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity="1" />
          <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity="0.72" />
        </radialGradient>
      </defs>

      {/* level glow behind the record */}
      <circle ref={glowRef} cx="50" cy="50" r="49" fill="none" stroke="rgb(var(--accent))" strokeWidth="2.5" opacity="0" />

      <g ref={discRef} style={{ transformOrigin: '50px 50px', transformBox: 'view-box' }}>
        <circle cx="50" cy="50" r="48" fill="url(#rom-disc)" />
        <circle cx="50" cy="50" r="47.6" fill="none" stroke="#2c2c33" strokeWidth="0.8" />
        {grooves.map((r, i) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke={i % 4 === 0 ? '#34343c' : '#22222a'} strokeWidth={i % 4 === 0 ? 0.55 : 0.35} />
        ))}
        {/* track gaps (wider bands between songs) */}
        <circle cx="50" cy="50" r="39.6" fill="none" stroke="#0a0a0c" strokeWidth="0.9" />
        <circle cx="50" cy="50" r="32.2" fill="none" stroke="#0a0a0c" strokeWidth="0.9" />
        {/* run-out groove */}
        <circle cx="50" cy="50" r="24" fill="none" stroke="#1e1e24" strokeWidth="2.4" />
        <path d="M50 26.2 a23.8 23.8 0 0 1 16 6.2" fill="none" stroke="#3a3a44" strokeWidth="0.35" />
        {/* label */}
        <circle cx="50" cy="50" r="17.5" fill="url(#rom-label)" />
        <circle cx="50" cy="50" r="17.5" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="0.6" />
        <circle cx="50" cy="50" r="13.5" fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="0.4" />
        <text x="50" y="43.2" textAnchor="middle" fontSize="4.4" fontWeight="800" letterSpacing="0.6" fill="rgb(var(--accent-ink))" fontFamily="Inter, system-ui, sans-serif">
          RUNOUT
        </text>
        <text x="50" y="60.6" textAnchor="middle" fontSize="3" letterSpacing="0.4" fill="rgb(var(--accent-ink))" fillOpacity="0.75" fontFamily="JetBrains Mono, monospace">
          33⅓ · A
        </text>
        <rect x="35" y="49.4" width="8" height="1.2" rx="0.6" fill="rgb(var(--accent-ink))" fillOpacity="0.5" />
        <rect x="57" y="49.4" width="8" height="1.2" rx="0.6" fill="rgb(var(--accent-ink))" fillOpacity="0.5" />
        {/* spindle */}
        <circle cx="50" cy="50" r="2.3" fill="#0a0a0c" />
        <circle cx="50" cy="50" r="2.3" fill="none" stroke="#fff" strokeOpacity="0.15" strokeWidth="0.4" />
      </g>

      {/* reflection does not rotate — exactly like light on a real record */}
      <path d="M50 2 A48 48 0 0 1 98 50 L50 50 Z" fill="url(#rom-sheen)" opacity="0.55" style={{ mixBlendMode: 'screen' }} />
      <path d="M50 98 A48 48 0 0 1 2 50 L50 50 Z" fill="url(#rom-sheen)" opacity="0.3" style={{ mixBlendMode: 'screen' }} />

      {showArm && (
        <g ref={armRef} style={{ transformOrigin: '92px 8px', transformBox: 'view-box', transition: 'transform 900ms cubic-bezier(.3,.7,.2,1)', transform: 'rotate(-28deg)' }}>
          <circle cx="92" cy="8" r="5.2" fill="#3f3f46" stroke="#18181b" strokeWidth="1" />
          <circle cx="92" cy="8" r="2" fill="#a1a1aa" />
          <path d="M92 8 L84 46 L74 58" fill="none" stroke="#d4d4d8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="68.5" y="55" width="8.5" height="5.5" rx="1.2" transform="rotate(-40 72.7 57.7)" fill="#e4e4e7" stroke="#18181b" strokeWidth="0.6" />
        </g>
      )}
    </svg>
  );
}

export default function VinylLogo() {
  const { playing, getLevel } = usePlayer();
  const { releases } = useArchive();
  const { t, lang } = useSettings();
  const [mode, setMode] = useState(0); // 0 = needle up, 33⅓ or 45 rpm
  const [popup, setPopup] = useState(null);
  const discRef = useRef(null);
  const glowRef = useRef(null);
  const armRef = useRef(null);
  const rpmRef = useRef(null);
  const phys = useRef({ angle: 0, vel: 0, raf: 0, last: 0 });
  const stopCrackle = useRef(null);
  const factIdx = useRef(Math.floor(Math.random() * 8));
  const popTimer = useRef(0);

  const targetRpm = mode || (playing ? RPM_33 : 0);
  const targetRef = useRef(0);
  targetRef.current = targetRpm;
  const levelRef = useRef(getLevel);
  levelRef.current = getLevel;

  // physics loop: smooth spin-up / slow spin-down, glow follows the music level
  useEffect(() => {
    const p = phys.current;
    if (armRef.current) armRef.current.style.transform = targetRpm ? 'rotate(0deg)' : 'rotate(-28deg)';
    const step = (ts) => {
      const dt = p.last ? Math.min(0.05, (ts - p.last) / 1000) : 0.016;
      p.last = ts;
      const target = degPerSec(targetRef.current);
      const k = target > p.vel ? 1.9 : 0.85; // motor is quicker than friction
      p.vel += (target - p.vel) * (1 - Math.exp(-k * dt));
      p.angle = (p.angle + p.vel * dt) % 360;
      if (discRef.current) discRef.current.style.transform = `rotate(${p.angle}deg)`;
      const level = levelRef.current();
      if (glowRef.current) {
        glowRef.current.setAttribute('opacity', String(Math.min(0.9, level * 1.1)));
        glowRef.current.setAttribute('stroke-width', String(1.5 + level * 4));
      }
      if (rpmRef.current) {
        const rpm = (p.vel * 60) / 360;
        rpmRef.current.textContent = rpm < 0.5 ? '0' : Math.abs(rpm - RPM_33) < 0.4 ? '33⅓' : rpm.toFixed(rpm > 40 ? 0 : 1);
      }
      if (target === 0 && p.vel < 0.5) {
        p.vel = 0;
        p.raf = 0;
        p.last = 0;
        if (glowRef.current) glowRef.current.setAttribute('opacity', '0');
        return;
      }
      p.raf = requestAnimationFrame(step);
    };
    if (!p.raf) p.raf = requestAnimationFrame(step);
    return () => {};
  }, [targetRpm]);

  useEffect(() => () => cancelAnimationFrame(phys.current.raf), []);

  const showPopup = (kind) => {
    clearTimeout(popTimer.current);
    const facts = FACTS[lang] || FACTS.en;
    let line;
    if (kind !== 'stopped' && releases && factIdx.current % 2 === 0) {
      const green = releases.filter((r) => r.status === 'green').length;
      const sec = releases.filter((r) => r.notOnline).reduce((a, r) => a + r.audioSeconds, 0);
      const h = sec >= 3600 ? `${(sec / 3600).toFixed(1)} h` : `${Math.round(sec / 60)} min`;
      line = t('vinyl.status', { r: releases.length, g: green, h });
    } else {
      line = facts[factIdx.current % facts.length];
    }
    factIdx.current++;
    setPopup({ kind, line });
    popTimer.current = setTimeout(() => setPopup(null), 5200);
  };

  const onClick = () => {
    if (mode === 0) {
      setMode(RPM_33);
      stopCrackle.current = playNeedleDrop({ volume: playing ? 0.25 : 0.5 });
      showPopup('33');
    } else if (mode === RPM_33) {
      setMode(45);
      playSpeedSwitch();
      showPopup('45');
    } else {
      setMode(0);
      stopCrackle.current?.();
      playNeedleLift();
      showPopup('stopped');
    }
  };

  return (
    <div className="relative">
      <button
        onClick={onClick}
        className="relative block rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 transition-transform active:scale-95"
        title="33⅓ / 45 RPM"
        aria-label="Spin the record"
      >
        <VinylSvg size={42} discRef={discRef} glowRef={glowRef} armRef={armRef} />
      </button>
      {popup && (
        <div className="absolute left-0 top-full mt-3 z-50 w-72 card p-3 shadow-2xl animate-pop-in">
          <div className="flex items-center gap-3">
            <div className="flex items-baseline gap-1 font-mono">
              <span ref={rpmRef} className="text-2xl font-semibold text-accent tabular-nums">
                {popup.kind === 'stopped' ? '0' : popup.kind}
              </span>
              <span className="text-[10px] text-faint uppercase tracking-widest">rpm</span>
            </div>
            <div className="flex gap-0.5" aria-hidden>
              {Array.from({ length: 12 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-1 h-3 rounded-sm ${popup.kind === 'stopped' ? 'bg-line' : 'bg-accent animate-pulse'}`}
                  style={popup.kind === 'stopped' ? undefined : { animationDuration: `${popup.kind === '45' ? 0.9 : 1.33}s`, animationDelay: `${i * 0.08}s` }}
                />
              ))}
            </div>
            <span className="ml-auto text-[10px] uppercase tracking-widest text-faint">
              {popup.kind === 'stopped' ? t('vinyl.stopped') : t('vinyl.speed', { rpm: popup.kind === '33' ? '33⅓' : '45' })}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-dim">{popup.line}</p>
        </div>
      )}
    </div>
  );
}
