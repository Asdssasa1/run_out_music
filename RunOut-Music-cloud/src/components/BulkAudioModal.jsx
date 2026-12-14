import { useEffect, useMemo, useState } from 'react';
import { Wand2 } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { allTracks, cx, fmtDur, uid } from '../lib/format.js';
import { matchFilesToTracks, positionFromName, readAudioDuration } from '../lib/media.js';
import { Modal, ProgressBar, Spinner } from './ui.jsx';

const NEW = '__new__';
const titleFromName = (name) =>
  String(name)
    .replace(/\.[^.]+$/, '')
    .replace(/^(?:track|titel)?\s*[-_]?\s*(?:[A-Da-d]\s?)?\d{1,2}\s*[-_. )]+\s*/i, '')
    .replace(/[_]+/g, ' ')
    .trim();

/**
 * Smart audio auto-matching: reads the real length of every selected file in the browser,
 * assigns files to tracklist slots (position in file name + duration closeness) and lets the
 * user correct everything before the upload starts.
 */
export default function BulkAudioModal({ release, files, onClose, onDone }) {
  const t = useT();
  const { toast } = useUI();
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(null);
  const tracks = useMemo(() => allTracks(release), [release]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const durations = await Promise.all(sorted.map(readAudioDuration));
      if (cancelled) return;
      const infos = sorted.map((f, i) => ({ file: f, name: f.name, duration: durations[i] }));
      const assign = matchFilesToTracks(
        infos,
        tracks.map((tr) => ({ id: tr.id, position: tr.position, duration: tr.duration, hasAudio: !!tr.audio })),
      );
      setRows(infos.map((info, i) => ({ ...info, target: assign[i] || (tracks.length ? '' : NEW) })));
    })();
    return () => {
      cancelled = true;
    };
  }, [files, tracks]);

  const usage = useMemo(() => {
    const m = new Map();
    for (const r of rows || []) if (r.target && r.target !== NEW) m.set(r.target, (m.get(r.target) || 0) + 1);
    return m;
  }, [rows]);

  const setTarget = (i, target) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, target } : r)));
  const active = (rows || []).filter((r) => r.target);

  const run = async () => {
    setBusy({ done: 0, total: active.length, name: '' });
    try {
      let current = release;
      // 1) create tracks for files marked "new track"
      const news = rows.filter((r) => r.target === NEW);
      if (news.length) {
        const sections = structuredClone(current.sections);
        if (!sections.length) sections.push({ id: uid(), name: 'CD', tracks: [] });
        const target = sections[sections.length - 1];
        for (const r of news) {
          const id = uid();
          r.newId = id;
          target.tracks.push({
            id,
            position: positionFromName(r.name) || String(target.tracks.length + 1),
            title: titleFromName(r.name),
            duration: r.duration ? Math.round(r.duration) : null,
            note: '',
            start: null,
          });
        }
        current = await api.update(current.id, { sections });
      }
      // 2) upload sequentially (large WAV/FLAC files → keep the disk calm)
      let done = 0;
      for (const r of active) {
        setBusy({ done, total: active.length, name: r.name, p: 0 });
        current = await api.uploadTrackAudio(current.id, r.target === NEW ? r.newId : r.target, r.file, (p) =>
          setBusy({ done, total: active.length, name: r.name, p }),
        );
        done++;
      }
      toast(t('bulk.done', { n: done }), 'success');
      onDone(current);
    } catch (e) {
      toast(e.message, 'error');
      setBusy(null);
    }
  };

  const deltaBadge = (r) => {
    const tr = tracks.find((x) => x.id === r.target);
    if (!tr?.duration || !r.duration) return <span className="text-faint">—</span>;
    const d = Math.round(r.duration - tr.duration);
    const abs = Math.abs(d);
    const cls = abs <= 3 ? 'text-safe bg-safe/10' : abs <= 15 ? 'text-work bg-work/10' : 'text-risk bg-risk/10';
    const label = abs <= 3 ? t('bulk.exact') : abs <= 15 ? t('bulk.close') : t('bulk.far');
    return (
      <span className={cx('inline-flex items-center gap-1 px-1.5 h-5 rounded font-mono text-[10px]', cls)} title={label}>
        {d > 0 ? '+' : ''}
        {d}s
      </span>
    );
  };

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={t('bulk.title')}
      icon={Wand2}
      wide
      footer={
        busy ? (
          <div className="w-full">
            <div className="flex justify-between text-xs text-dim mb-1.5">
              <span className="truncate">{t('rel.uploading', { name: busy.name })}</span>
              <span className="font-mono">
                {busy.done}/{busy.total}
              </span>
            </div>
            <ProgressBar value={(busy.done + (busy.p || 0)) / Math.max(1, busy.total)} />
          </div>
        ) : (
          <>
            <button className="btn" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button className="btn btn-primary" disabled={!rows || !active.length} onClick={run}>
              {t('bulk.go', { n: active.length })}
            </button>
          </>
        )
      }
    >
      <p className="text-xs text-dim mb-4 leading-relaxed">{t('bulk.explain')}</p>
      {!rows ? (
        <div className="flex items-center gap-3 text-sm text-dim py-8 justify-center">
          <Spinner /> {t('bulk.reading')}
        </div>
      ) : (
        <div className="border border-line rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface">
              <tr className="text-left text-[11px] uppercase tracking-wider text-faint">
                <th className="py-2 px-3 font-semibold">{t('bulk.file')}</th>
                <th className="py-2 px-3 font-semibold w-20">{t('bulk.length')}</th>
                <th className="py-2 px-3 font-semibold">{t('bulk.track')}</th>
                <th className="py-2 px-3 font-semibold w-16">{t('bulk.delta')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.name + i} className="border-t border-line">
                  <td className="py-2 px-3 max-w-[16rem] truncate text-xs" title={r.name}>
                    {r.name}
                  </td>
                  <td className="py-2 px-3 font-mono text-xs text-dim">{fmtDur(r.duration) || '?'}</td>
                  <td className="py-2 px-3">
                    <select
                      className={cx('input h-8 text-xs', r.target && r.target !== NEW && usage.get(r.target) > 1 && 'border-risk/70')}
                      value={r.target}
                      onChange={(e) => setTarget(i, e.target.value)}
                    >
                      <option value="">{t('bulk.skip')}</option>
                      <option value={NEW}>{t('bulk.newTrack')}</option>
                      {tracks.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          {[tr.sectionName, tr.position].filter(Boolean).join(' · ')} — {tr.title || '…'} {tr.duration ? `(${fmtDur(tr.duration)})` : ''}
                          {tr.audio ? ' ♪' : ''}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 px-3">{deltaBadge(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
