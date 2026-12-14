import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, ImagePlus, Images, Pencil, Star, Trash2 } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { SCAN_TYPES, cx, fmtBytes } from '../lib/format.js';
import Lightbox from './Lightbox.jsx';
import { Empty, ProgressBar, Spinner } from './ui.jsx';

/** Digital booklet: unlimited hi-res scans, typed, captioned, re-orderable, one is the cover. */
export default function Booklet({ release, onChange }) {
  const t = useT();
  const { toast, confirm } = useUI();
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [drag, setDrag] = useState(false);
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [caaBusy, setCaaBusy] = useState(false);
  const scans = release.scans;

  const upload = async (files) => {
    const images = [...files].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(f.name));
    if (!images.length) return;
    setProgress(0);
    try {
      onChange(await api.uploadScans(release.id, images, {}, setProgress));
    } catch (e) {
      toast(e.message, 'error');
    }
    setProgress(null);
  };

  const act = async (fn) => {
    try {
      onChange(await fn());
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const move = (i, dir) => {
    const ids = scans.map((s) => s.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    act(() => api.orderScans(release.id, ids));
  };

  const remove = async (s) => {
    if (await confirm(t('scan.deleteConfirm'), { danger: true })) act(() => api.deleteScan(release.id, s.id));
  };

  const importCaa = async () => {
    setCaaBusy(true);
    try {
      const res = await api.importCaa(release.id, release.mbid);
      onChange(res.release);
      toast(`+${res.added}`, 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
    setCaaBusy(false);
  };

  return (
    <div className="space-y-5">
      <div
        className={cx(
          'relative rounded-xl border-2 border-dashed transition-colors cursor-pointer grain',
          drag ? 'border-accent bg-accent/5' : 'border-line hover:border-faint/60',
        )}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          upload(e.dataTransfer.files);
        }}
      >
        <div className="flex items-center gap-4 px-5 py-4">
          <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center shrink-0">
            <ImagePlus className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium">{t('scan.upload')}</div>
            <div className="text-xs text-faint">{t('scan.drop')}</div>
          </div>
          {release.mbid && (
            <button
              className="btn btn-sm ml-auto"
              onClick={(e) => {
                e.stopPropagation();
                importCaa();
              }}
              disabled={caaBusy}
            >
              {caaBusy ? <Spinner className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              {t('scan.caa')}
            </button>
          )}
        </div>
        {progress !== null && <ProgressBar value={progress} className="mx-5 mb-4" />}
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            upload(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {!scans.length ? (
        <Empty icon={Images}>{t('scan.empty')}</Empty>
      ) : (
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {scans.map((s, i) => {
            const isCover = s.id === release.coverId;
            return (
              <figure key={s.id} className={cx('group card overflow-hidden', isCover && 'ring-1 ring-accent/60')}>
                <button className="relative block w-full aspect-square bg-surface overflow-hidden" onClick={() => setOpen(i)}>
                  <img src={s.url} alt={s.caption || s.type} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform" />
                  {isCover && (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 h-6 px-2 rounded-md bg-accent text-accent-ink text-[10px] font-semibold uppercase tracking-wide">
                      <Star className="w-3 h-3" fill="currentColor" /> {t('scan.isCover')}
                    </span>
                  )}
                </button>
                <figcaption className="p-3 border-t border-line">
                  {editing === s.id ? (
                    <ScanEditor
                      scan={s}
                      onCancel={() => setEditing(null)}
                      onSave={async (patch) => {
                        await act(() => api.patchScan(release.id, s.id, patch));
                        setEditing(null);
                      }}
                    />
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium truncate">{t(`scan.type.${s.type}`)}</span>
                        <span className="ml-auto text-[10px] font-mono text-faint">{fmtBytes(s.size)}</span>
                      </div>
                      <div className="text-[11px] text-faint truncate h-4" title={s.caption}>
                        {s.caption}
                      </div>
                      <div className="flex items-center gap-0.5 mt-2 -ml-1.5">
                        <button className="icon-btn w-7 h-7" onClick={() => move(i, -1)} disabled={i === 0} title="←">
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button className="icon-btn w-7 h-7" onClick={() => move(i, 1)} disabled={i === scans.length - 1} title="→">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button className="icon-btn w-7 h-7" onClick={() => setEditing(s.id)} title={t('common.edit')}>
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!isCover && (
                          <button className="icon-btn w-7 h-7" onClick={() => act(() => api.setCover(release.id, s.id))} title={t('scan.makeCover')}>
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button className="icon-btn w-7 h-7 ml-auto hover:text-risk" onClick={() => remove(s)} title={t('common.delete')}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}

      {open !== null && <Lightbox scans={scans} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ScanEditor({ scan, onSave, onCancel }) {
  const t = useT();
  const [type, setType] = useState(scan.type);
  const [caption, setCaption] = useState(scan.caption);
  return (
    <div className="space-y-2">
      <select className="input h-8 text-xs" value={type} onChange={(e) => setType(e.target.value)}>
        {SCAN_TYPES.map((x) => (
          <option key={x} value={x}>
            {t(`scan.type.${x}`)}
          </option>
        ))}
      </select>
      <input className="input h-8 text-xs" value={caption} placeholder={t('scan.caption')} onChange={(e) => setCaption(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSave({ type, caption })} />
      <div className="flex justify-end gap-1.5">
        <button className="btn btn-sm btn-ghost" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button className="btn btn-sm btn-primary" onClick={() => onSave({ type, caption })}>
          {t('common.save')}
        </button>
      </div>
    </div>
  );
}
