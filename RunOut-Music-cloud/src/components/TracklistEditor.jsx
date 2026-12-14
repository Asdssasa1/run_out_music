import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, FileAudio2, GripVertical, Hash, Plus, StickyNote, Trash2 } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { cx, fmtDur, isSided, parseDur, sectionTotal, uid } from '../lib/format.js';

/** Text input that edits a duration in seconds as "MM:SS" without fighting the user while typing. */
export function DurationInput({ value, onChange, className = '' }) {
  const [text, setText] = useState(fmtDur(value));
  useEffect(() => setText(fmtDur(value)), [value]);
  return (
    <input
      className={cx('input font-mono text-xs text-center', className)}
      value={text}
      placeholder="00:00"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const sec = parseDur(text);
        onChange(sec);
        setText(fmtDur(sec));
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

const newTrack = (position = '') => ({ id: uid(), position, title: '', duration: null, note: '', start: null, audio: null });

/**
 * Branching tracklist editor: sections (Side A/B, CD 1/2, Bonus…), drag & drop between
 * sections, per-track notes, renumbering.
 */
export default function TracklistEditor({ sections, format, onChange }) {
  const t = useT();
  const { confirm } = useUI();
  const [drag, setDrag] = useState(null); // { trackId }
  const [over, setOver] = useState(null); // { sectionId, index }
  const [notes, setNotes] = useState(() => new Set());
  const sided = isSided(format);

  const update = (fn) => onChange(fn(structuredClone(sections)));

  const addSection = (name) =>
    update((s) => {
      s.push({ id: uid(), name: name || (sided ? `Side ${String.fromCharCode(65 + s.length)}` : s.length ? `CD ${s.length + 1}` : 'CD'), audio: null, tracks: [] });
      return s;
    });

  const preset = (names) =>
    update((s) => {
      // rename existing sections in order, add missing ones
      names.forEach((n, i) => {
        if (s[i]) s[i].name = n;
        else s.push({ id: uid(), name: n, audio: null, tracks: [] });
      });
      return s;
    });

  const addTrack = (si) =>
    update((s) => {
      const sec = s[si];
      const n = sec.tracks.length + 1;
      const prefix = sided && /side\s+([a-z])/i.test(sec.name) ? sec.name.match(/side\s+([a-z])/i)[1].toUpperCase() : '';
      const continuing = !sided ? s.slice(0, si).reduce((a, x) => a + x.tracks.length, 0) : 0;
      sec.tracks.push(newTrack(prefix ? `${prefix}${n}` : String(continuing + n)));
      return s;
    });

  const renumber = () =>
    update((s) => {
      let running = 0;
      s.forEach((sec) => {
        const m = sec.name.match(/side\s+([a-z])/i);
        sec.tracks.forEach((tr, i) => {
          running++;
          tr.position = sided && m ? `${m[1].toUpperCase()}${i + 1}` : String(/^cd\s*\d/i.test(sec.name) ? i + 1 : running);
        });
      });
      return s;
    });

  const setTrack = (si, ti, patch) =>
    update((s) => {
      Object.assign(s[si].tracks[ti], patch);
      return s;
    });

  const removeTrack = async (si, ti) => {
    if (sections[si].tracks[ti].audio && !(await confirm(t('ed.trackHasAudio'), { danger: true }))) return;
    update((s) => {
      s[si].tracks.splice(ti, 1);
      return s;
    });
  };

  const removeSection = async (si) => {
    const sec = sections[si];
    if ((sec.audio || sec.tracks.some((x) => x.audio)) && !(await confirm(t('ed.sectionHasAudio'), { danger: true }))) return;
    update((s) => {
      s.splice(si, 1);
      return s;
    });
  };

  const moveSection = (si, dir) =>
    update((s) => {
      const j = si + dir;
      if (j < 0 || j >= s.length) return s;
      [s[si], s[j]] = [s[j], s[si]];
      return s;
    });

  const moveTrack = (si, ti, dir) =>
    update((s) => {
      const list = s[si].tracks;
      const j = ti + dir;
      if (j >= 0 && j < list.length) [list[ti], list[j]] = [list[j], list[ti]];
      else if (j < 0 && si > 0) s[si - 1].tracks.push(list.splice(ti, 1)[0]);
      else if (j >= list.length && si < s.length - 1) s[si + 1].tracks.unshift(list.splice(ti, 1)[0]);
      return s;
    });

  const drop = (sectionId, index) => {
    if (!drag) return;
    update((s) => {
      let moving = null;
      let fromSec = null;
      let fromIdx = -1;
      s.forEach((sec) => {
        const i = sec.tracks.findIndex((x) => x.id === drag.trackId);
        if (i >= 0) {
          fromSec = sec;
          fromIdx = i;
          moving = sec.tracks[i];
        }
      });
      if (!moving) return s;
      fromSec.tracks.splice(fromIdx, 1);
      const target = s.find((x) => x.id === sectionId);
      let at = index;
      if (fromSec === target && fromIdx < index) at--;
      target.tracks.splice(Math.max(0, Math.min(at, target.tracks.length)), 0, moving);
      return s;
    });
    setDrag(null);
    setOver(null);
  };

  const toggleNote = (id) =>
    setNotes((n) => {
      const x = new Set(n);
      if (x.has(id)) x.delete(id);
      else x.add(id);
      return x;
    });

  const total = sections.reduce((a, s) => a + sectionTotal(s), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] uppercase tracking-wider text-faint mr-1">{t('ed.presets')}</span>
        <button type="button" className="btn btn-sm" onClick={() => preset(['Side A', 'Side B'])}>
          {t('ed.sidesAB')}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => preset(['CD 1', 'CD 2'])}>
          {t('ed.cd12')}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => addSection('Bonus tracks')}>
          {t('ed.bonus')}
        </button>
        <button type="button" className="btn btn-sm" onClick={renumber}>
          <Hash className="w-3.5 h-3.5" /> {t('ed.renumber')}
        </button>
        <span className="ml-auto text-xs text-faint">
          {t('ed.totalTime')}: <span className="font-mono text-dim">{fmtDur(total) || '—'}</span>
        </span>
      </div>
      <p className="text-[11px] text-faint -mt-1">{t('ed.dragHint')}</p>

      {sections.map((sec, si) => (
        <div key={sec.id} className="panel overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-line bg-card/60">
            <input
              className="input h-8 max-w-[16rem] font-semibold"
              value={sec.name}
              aria-label={t('ed.sectionName')}
              onChange={(e) =>
                update((s) => {
                  s[si].name = e.target.value;
                  return s;
                })
              }
            />
            <span className="text-[11px] font-mono text-faint">
              {sec.tracks.length} · {fmtDur(sectionTotal(sec)) || '—'}
            </span>
            {sec.audio && (
              <span className="text-[11px] text-accent inline-flex items-center gap-1">
                <FileAudio2 className="w-3.5 h-3.5" /> {fmtDur(sec.audio.duration)}
              </span>
            )}
            <div className="ml-auto flex items-center">
              <button type="button" className="icon-btn w-8 h-8" onClick={() => moveSection(si, -1)} disabled={si === 0}>
                <ChevronUp className="w-4 h-4" />
              </button>
              <button type="button" className="icon-btn w-8 h-8" onClick={() => moveSection(si, 1)} disabled={si === sections.length - 1}>
                <ChevronDown className="w-4 h-4" />
              </button>
              <button type="button" className="icon-btn w-8 h-8 hover:text-risk" onClick={() => removeSection(si)}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <ol
            className="min-h-[12px]"
            onDragOver={(e) => {
              if (!drag) return;
              e.preventDefault();
              if (!sec.tracks.length) setOver({ sectionId: sec.id, index: 0 });
            }}
            onDrop={(e) => {
              e.preventDefault();
              drop(sec.id, over?.sectionId === sec.id ? over.index : sec.tracks.length);
            }}
          >
            {sec.tracks.map((tr, ti) => (
              <li
                key={tr.id}
                className={cx(
                  'border-b border-line/60 last:border-0 transition-colors',
                  drag?.trackId === tr.id && 'opacity-40',
                  over?.sectionId === sec.id && over.index === ti && 'shadow-[inset_0_2px_0_0_rgb(var(--accent))]',
                )}
                onDragOver={(e) => {
                  if (!drag) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const r = e.currentTarget.getBoundingClientRect();
                  setOver({ sectionId: sec.id, index: e.clientY > r.top + r.height / 2 ? ti + 1 : ti });
                }}
              >
                <div className="flex items-center gap-2 px-2 py-1.5">
                  <span
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', tr.id);
                      setDrag({ trackId: tr.id });
                    }}
                    onDragEnd={() => {
                      setDrag(null);
                      setOver(null);
                    }}
                    className="cursor-grab active:cursor-grabbing text-faint hover:text-ink p-1"
                    title={t('ed.dragHint')}
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <input className="input h-8 w-14 font-mono text-xs text-center px-1" value={tr.position} placeholder={t('ed.pos')} onChange={(e) => setTrack(si, ti, { position: e.target.value })} />
                  <input className="input h-8 flex-1 min-w-0" value={tr.title} placeholder={t('ed.trackTitle')} onChange={(e) => setTrack(si, ti, { title: e.target.value })} />
                  <DurationInput className="h-8 w-20" value={tr.duration} onChange={(v) => setTrack(si, ti, { duration: v })} />
                  {tr.audio && <FileAudio2 className="w-4 h-4 text-safe shrink-0" title={tr.audio.originalName} />}
                  <button type="button" className={cx('icon-btn w-8 h-8', (tr.note || notes.has(tr.id)) && 'text-accent')} onClick={() => toggleNote(tr.id)} title={t('rel.note')}>
                    <StickyNote className="w-3.5 h-3.5" />
                  </button>
                  <div className="hidden sm:flex flex-col">
                    <button type="button" className="text-faint hover:text-ink h-4" onClick={() => moveTrack(si, ti, -1)}>
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className="text-faint hover:text-ink h-4" onClick={() => moveTrack(si, ti, 1)}>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button type="button" className="icon-btn w-8 h-8 hover:text-risk" onClick={() => removeTrack(si, ti)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {(notes.has(tr.id) || tr.note) && (
                  <div className="pl-[5.6rem] pr-12 pb-2">
                    <input className="input h-8 text-xs" value={tr.note} placeholder={t('rel.notePh')} onChange={(e) => setTrack(si, ti, { note: e.target.value })} />
                  </div>
                )}
              </li>
            ))}
            {over?.sectionId === sec.id && over.index === sec.tracks.length && sec.tracks.length > 0 && <li className="h-0.5 bg-accent" />}
          </ol>
          <div className="px-3 py-2 border-t border-line/60">
            <button type="button" className="btn btn-sm btn-ghost text-dim" onClick={() => addTrack(si)}>
              <Plus className="w-3.5 h-3.5" /> {t('ed.addTrack')}
            </button>
          </div>
        </div>
      ))}

      <button type="button" className="btn w-full border-dashed" onClick={() => addSection()}>
        <Plus className="w-4 h-4" /> {t('ed.addSection')}
      </button>
    </div>
  );
}
