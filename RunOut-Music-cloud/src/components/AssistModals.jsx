// The three recognition levels + the online helper:
//   1. OCR (Tesseract.js in the browser, engine from CDN)   2. JSON bridge for free AI web chats
//   3. One-click AI with own API key               +  MusicBrainz / Cover Art Archive lookup
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Check, ClipboardCopy, Globe, ImagePlus, ScanText, Search, Sparkles } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { BRIDGE_PROMPT, extractJson, jsonToPatch } from '../lib/bridge.js';
import { cx, fmtDur } from '../lib/format.js';
import { downscaleImage } from '../lib/media.js';
import { parseTracklistText } from '../lib/ocrParser.js';
import { Modal, ProgressBar, Spinner } from './ui.jsx';

/** Clipboard that also works on http://192.168.x.x (no secure context). */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

function PhotoPicker({ files, setFiles, multiple = false, label }) {
  const input = useRef(null);
  const [previews, setPreviews] = useState([]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  const add = (list) => {
    const imgs = [...list].filter((f) => /^image\//.test(f.type));
    setFiles(multiple ? [...files, ...imgs].slice(0, 6) : imgs.slice(0, 1));
  };
  return (
    <div
      className="rounded-xl border-2 border-dashed border-line hover:border-faint/60 transition-colors p-3 cursor-pointer grain"
      onClick={() => input.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(e.dataTransfer.files);
      }}
    >
      {files.length ? (
        <div className="flex gap-2 flex-wrap">
          {previews.map((u, i) => (
            <img key={u} src={u} alt="" className="h-24 rounded-md object-contain bg-black/30" title={files[i]?.name} />
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-3 text-sm text-dim py-3 px-1">
          <ImagePlus className="w-5 h-5 text-accent" />
          {label}
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function TracklistPreview({ sections }) {
  return (
    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
      {sections.map((s) => (
        <div key={s.id || s.name}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-accent mb-1">{s.name}</div>
          <ol className="text-sm divide-y divide-line/60 border border-line rounded-lg">
            {s.tracks.map((tr, i) => (
              <li key={tr.id || i} className="flex items-center gap-3 px-3 py-1.5">
                <span className="w-8 font-mono text-[11px] text-faint">{tr.position}</span>
                <span className="flex-1 truncate">{tr.title}</span>
                <span className="font-mono text-xs text-dim">{fmtDur(tr.duration) || '—'}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- 1. OCR in the browser
// The OCR engine (~5 MB wasm) and language data (~4 MB) are not part of the project: they are
// loaded on first use from the official jsDelivr CDN, pinned to the installed tesseract.js
// version, and then cached by the browser. Recognition itself runs locally – the photo never
// leaves the browser. Without a connection the dialog explains that and the text field below
// still accepts a pasted / typed tracklist, which the parser handles the same way.
const TESSERACT_VERSION = '5.1.1'; // keep in sync with package.json
const OCR_CDN = {
  workerPath: `https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/worker.min.js`,
  corePath: `https://cdn.jsdelivr.net/npm/tesseract.js-core@${TESSERACT_VERSION}`,
  // langPath left unset: tesseract.js then loads https://cdn.jsdelivr.net/npm/@tesseract.js-data/<lang>/4.0.0_best_int
};
const OCR_LOAD_TIMEOUT = 90000;

const withTimeout = (promise, ms, message) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error(message), { offline: true })), ms))]);

export function OcrModal({ onClose, onApplyTracks, onHint, onKeepPhoto }) {
  const t = useT();
  const { toast } = useUI();
  const [files, setFiles] = useState([]);
  const [langs, setLangs] = useState('eng+deu');
  const [stage, setStage] = useState(null); // null | loading | {p}
  const [ocrError, setOcrError] = useState('');
  const [text, setText] = useState('');
  const [keep, setKeep] = useState(true);
  const parsed = useMemo(() => parseTracklistText(text), [text]);

  const run = async () => {
    if (!files[0]) return;
    setOcrError('');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOcrError(t('ocr.offline'));
      return;
    }
    setStage({ p: 0, loading: true });
    let worker;
    try {
      const { createWorker } = await import('tesseract.js');
      worker = await withTimeout(
        createWorker(langs.split('+'), 1, {
          ...OCR_CDN,
          errorHandler: () => {}, // load errors reject createWorker – handled below
          logger: (m) => {
            if (m.status === 'recognizing text') setStage({ p: m.progress });
          },
        }),
        OCR_LOAD_TIMEOUT,
        'timeout',
      );
      const img = await downscaleImage(files[0], 2600, 0.95);
      const { data } = await worker.recognize(img);
      setText(data.text || '');
    } catch (e) {
      const msg = String(e?.message || e || '');
      const network = e?.offline || /fetch|network|load|importScripts|NetworkError|timeout|wasm|Failed/i.test(msg) || navigator.onLine === false;
      setOcrError(network ? t('ocr.offline') : `${t('ocr.failed')} ${msg}`);
      if (!network) toast(`OCR: ${msg}`, 'error');
    } finally {
      try {
        await worker?.terminate?.();
      } catch {
        // worker never started
      }
      setStage(null);
    }
  };

  const apply = (mode) => {
    onApplyTracks(parsed.sections, mode);
    if (keep && files[0]) onKeepPhoto(files[0]);
    onClose();
  };

  const layoutKey = parsed.layout === 'sides' ? 'ocr.layout.sides' : parsed.layout === 'cd' ? 'ocr.layout.cd' : 'ocr.layout.plain';

  return (
    <Modal
      open
      onClose={onClose}
      title={t('ocr.title')}
      icon={ScanText}
      wide
      footer={
        <>
          <label className="mr-auto flex items-center gap-2 text-xs text-dim">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> {t('ocr.keepPhoto')}
          </label>
          <button className="btn" onClick={() => apply('append')} disabled={!parsed.sections.length}>
            {t('ocr.append')}
          </button>
          <button className="btn btn-primary" onClick={() => apply('replace')} disabled={!parsed.sections.length}>
            {t('ocr.replace')}
          </button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <PhotoPicker files={files} setFiles={setFiles} label={t('ocr.pick')} />
          <div className="flex items-center gap-2">
            <select className="input w-auto" value={langs} onChange={(e) => setLangs(e.target.value)} title={t('ocr.lang')}>
              <option value="eng+deu">English + Deutsch</option>
              <option value="eng">English</option>
              <option value="deu">Deutsch</option>
            </select>
            <button className="btn btn-primary ml-auto" onClick={run} disabled={!files[0] || !!stage}>
              {stage ? <Spinner /> : <ScanText className="w-4 h-4" />}
              {t('ai.run')}
            </button>
          </div>
          {stage && (
            <div>
              <div className="text-xs text-dim mb-1.5">{stage.loading ? t('ocr.loading') : t('ocr.running', { p: Math.round(stage.p * 100) })}</div>
              <ProgressBar value={stage.p} />
            </div>
          )}
          {ocrError && (
            <div role="alert" className="rounded-lg border border-risk/40 bg-risk/10 px-3 py-2 text-xs leading-relaxed text-ink">
              {ocrError}
            </div>
          )}
          <p className="text-[11px] text-faint leading-relaxed">{t('ocr.cdnNote')}</p>
          <label className="block">
            <span className="field-label">{t('ocr.raw')}</span>
            <textarea className="input font-mono text-xs" rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder={'1. Title 03:42\n2. Title 04:15\n…\n\nSide A\nA1 Title 3:12'} />
          </label>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="field-label mb-0">{t('ocr.parsed')}</span>
            {text && <span className="ml-auto text-[11px] px-2 h-5 inline-flex items-center rounded-full bg-accent/10 text-accent">{t(layoutKey)}</span>}
          </div>
          {parsed.sections.length ? <TracklistPreview sections={parsed.sections} /> : <p className="text-sm text-faint py-6">{t('ocr.none')}</p>}
          {parsed.hints.length > 0 && (
            <div>
              <div className="field-label">{t('ocr.hints')}</div>
              <div className="flex flex-wrap gap-1.5">
                {parsed.hints.map((h) => (
                  <button key={h.field + h.value} className="chip" onClick={() => onHint(h.field, h.value)} title={h.field}>
                    <span className="text-faint">{t(`f.${h.field}`) !== `f.${h.field}` ? t(`f.${h.field}`) : h.field}:</span> {h.value}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- 2. JSON bridge (free web chat)
function PatchSummary({ result }) {
  const t = useT();
  if (!result) return null;
  if (result.error) return <p className="text-sm text-risk">{t('br.invalid', { msg: result.error })}</p>;
  const p = result.patch;
  const rows = ['artist', 'title', 'year', 'label', 'catalogNumber', 'format', 'country', 'city', 'barcode'].filter((k) => p[k]);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm text-safe">
        <Check className="w-4 h-4" /> {t('br.fieldsFound', { n: result.count, t: result.tracks })}
      </div>
      {rows.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {rows.map((k) => (
            <div key={k} className="contents">
              <dt className="text-faint text-xs pt-0.5">{t(`f.${k}`)}</dt>
              <dd className="truncate">{p[k]}</dd>
            </div>
          ))}
          {p.matrix?.runout && (
            <div className="contents">
              <dt className="text-faint text-xs pt-0.5">{t('f.runout')}</dt>
              <dd className="font-mono text-xs truncate">{p.matrix.runout}</dd>
            </div>
          )}
        </dl>
      )}
      {p.sections && <TracklistPreview sections={p.sections} />}
    </div>
  );
}

function Step({ n, title, sub, children }) {
  return (
    <div className="flex gap-4">
      <div className="w-7 h-7 rounded-full bg-accent/15 text-accent font-mono text-sm font-bold flex items-center justify-center shrink-0">{n}</div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {sub && <div className="text-xs text-faint mt-0.5 mb-2">{sub}</div>}
        {children}
      </div>
    </div>
  );
}

export function BridgeModal({ onClose, onApply }) {
  const t = useT();
  const [answer, setAnswer] = useState('');
  const [copied, setCopied] = useState(false);
  const [replace, setReplace] = useState(true);
  const result = useMemo(() => {
    if (!answer.trim()) return null;
    try {
      return jsonToPatch(extractJson(answer));
    } catch (e) {
      return { error: e.message };
    }
  }, [answer]);

  const copy = async () => {
    if (await copyText(BRIDGE_PROMPT)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('br.title')}
      icon={Sparkles}
      wide
      footer={
        <>
          <select className="input w-auto mr-auto h-9" value={replace ? 'r' : 'k'} onChange={(e) => setReplace(e.target.value === 'r')}>
            <option value="r">{t('br.mode.replace')}</option>
            <option value="k">{t('br.mode.keep')}</option>
          </select>
          <button className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            className="btn btn-primary"
            disabled={!result || result.error}
            onClick={() => {
              onApply(result.patch, { replaceTracks: replace });
              onClose();
            }}
          >
            {t('common.apply')}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <Step n="1" title={t('br.step1')} sub={t('br.step1.sub')}>
          <button className="btn btn-primary" onClick={copy}>
            {copied ? <Check className="w-4 h-4" /> : <ClipboardCopy className="w-4 h-4" />}
            {copied ? t('common.copied') : t('br.copy')}
          </button>
          <details className="mt-2">
            <summary className="text-[11px] text-faint cursor-pointer hover:text-dim">Prompt</summary>
            <pre className="mt-2 text-[11px] font-mono whitespace-pre-wrap bg-surface border border-line rounded-lg p-3 max-h-48 overflow-y-auto text-dim">{BRIDGE_PROMPT}</pre>
          </details>
        </Step>
        <Step n="2" title={t('br.step2')} sub={t('br.step2.sub')}>
          <div className="flex gap-2">
            <a className="btn btn-sm" href="https://chatgpt.com/" target="_blank" rel="noreferrer">
              <Globe className="w-3.5 h-3.5" /> ChatGPT
            </a>
            <a className="btn btn-sm" href="https://claude.ai/new" target="_blank" rel="noreferrer">
              <Globe className="w-3.5 h-3.5" /> Claude
            </a>
          </div>
        </Step>
        <Step n="3" title={t('br.step3')}>
          <div className="grid gap-4 lg:grid-cols-2">
            <textarea className="input font-mono text-xs" rows={12} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t('br.paste')} />
            <div className="min-w-0">
              <div className="field-label">{t('br.preview')}</div>
              <PatchSummary result={result} />
            </div>
          </div>
        </Step>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- 3. AI with own key
export function AiModal({ onClose, onApply, onKeepPhotos }) {
  const t = useT();
  const { toast } = useUI();
  const [settings, setSettings] = useState(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [keep, setKeep] = useState(true);
  const [replace, setReplace] = useState(true);

  useEffect(() => {
    api.settings().then(setSettings).catch((e) => toast(e.message, 'error'));
  }, [toast]);

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      const imgs = await Promise.all(files.map((f) => downscaleImage(f, 2000, 0.88)));
      const { text } = await api.aiRecognize(imgs, BRIDGE_PROMPT);
      setResult(jsonToPatch(extractJson(text)));
    } catch (e) {
      setResult({ error: e.message });
    }
    setBusy(false);
  };

  const provider = settings?.ai?.provider === 'gemini' ? 'Google Gemini' : 'OpenAI';

  return (
    <Modal
      open
      onClose={onClose}
      title={t('ai.title')}
      icon={Bot}
      wide
      footer={
        <>
          <label className="mr-auto flex items-center gap-2 text-xs text-dim">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> {t('ocr.keepPhoto')}
          </label>
          <select className="input w-auto h-9" value={replace ? 'r' : 'k'} onChange={(e) => setReplace(e.target.value === 'r')}>
            <option value="r">{t('br.mode.replace')}</option>
            <option value="k">{t('br.mode.keep')}</option>
          </select>
          <button
            className="btn btn-primary"
            disabled={!result || result.error}
            onClick={() => {
              onApply(result.patch, { replaceTracks: replace });
              if (keep) onKeepPhotos(files);
              onClose();
            }}
          >
            {t('common.apply')}
          </button>
        </>
      }
    >
      {!settings ? (
        <Spinner />
      ) : !settings.ai.hasKey ? (
        <div className="text-sm text-dim space-y-3">
          <p>{t('ai.noKey')}</p>
          <Link className="btn" to="/settings" onClick={onClose}>
            {t('ai.toSettings')}
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <PhotoPicker files={files} setFiles={setFiles} multiple label={t('ai.pick')} />
            <button className="btn btn-primary w-full" disabled={!files.length || busy} onClick={run}>
              {busy ? <Spinner /> : <Sparkles className="w-4 h-4" />}
              {busy ? t('ai.running', { provider }) : `${t('ai.run')} · ${provider}`}
            </button>
            <p className="text-[11px] text-faint">
              {provider} · {settings.ai.model || settings.ai.defaultModels[settings.ai.provider]}
            </p>
          </div>
          <div className="min-w-0">
            <div className="field-label">{t('br.preview')}</div>
            {result ? <PatchSummary result={result} /> : <p className="text-sm text-faint">—</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- MusicBrainz + Cover Art Archive
export function MusicBrainzModal({ draft, onClose, onApply }) {
  const t = useT();
  const [mode, setMode] = useState(draft.barcode ? 'barcode' : draft.catalogNumber ? 'catno' : 'text');
  const [q, setQ] = useState(draft.barcode || draft.catalogNumber || draft.title || '');
  const [artist, setArtist] = useState(draft.artist || '');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [withCover, setWithCover] = useState(true);
  const [picking, setPicking] = useState(null);

  const search = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResults(await api.mbSearch(mode, q, mode === 'text' ? artist : ''));
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const pick = async (r) => {
    setPicking(r.mbid);
    try {
      const { release, hasCoverArt } = await api.mbRelease(r.mbid);
      const { patch } = jsonToPatch(release);
      onApply(patch, { replaceTracks: true, caa: withCover && hasCoverArt ? r.mbid : null });
      onClose();
    } catch (err) {
      setError(err.message);
      setPicking(null);
    }
  };

  return (
    <Modal open onClose={onClose} title={t('mb.title')} icon={Search} wide>
      <p className="text-xs text-faint mb-4 flex items-center gap-2">
        <Globe className="w-3.5 h-3.5" /> {t('mb.offline')}
      </p>
      <form onSubmit={search} className="flex flex-wrap gap-2 mb-4">
        <select className="input w-auto" value={mode} onChange={(e) => setMode(e.target.value)}>
          {['text', 'catno', 'barcode'].map((m) => (
            <option key={m} value={m}>
              {t(`mb.mode.${m}`)}
            </option>
          ))}
        </select>
        <input className="input flex-1 min-w-[180px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('mb.query')} />
        {mode === 'text' && <input className="input w-48" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder={t('mb.artist')} />}
        <button className="btn btn-primary" disabled={!q.trim() || busy}>
          {busy ? <Spinner /> : <Search className="w-4 h-4" />} {t('common.search')}
        </button>
      </form>
      <label className="flex items-center gap-2 text-xs text-dim mb-3">
        <input type="checkbox" checked={withCover} onChange={(e) => setWithCover(e.target.checked)} /> {t('mb.withCover')}
      </label>
      {error && <p className="text-sm text-risk mb-3">{error}</p>}
      {results && !results.length && <p className="text-sm text-faint py-6 text-center">{t('mb.noResults')}</p>}
      {results?.length > 0 && (
        <ul className="divide-y divide-line border border-line rounded-lg max-h-[50vh] overflow-y-auto">
          {results.map((r) => (
            <li key={r.mbid} className="flex items-center gap-3 px-3 py-2.5 hover:bg-raised/60">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">
                  {r.artist} — {r.title}
                </div>
                <div className="text-[11px] text-faint truncate">
                  {[r.date, r.country, r.label, r.catno, r.format, t('mb.tracks', { n: r.trackCount }), r.barcode].filter(Boolean).join(' · ')}
                </div>
              </div>
              <span className={cx('font-mono text-[10px] px-1.5 rounded', r.score >= 90 ? 'text-safe bg-safe/10' : 'text-faint bg-raised')}>{r.score}</span>
              <button className="btn btn-sm" onClick={() => pick(r)} disabled={!!picking}>
                {picking === r.mbid ? <Spinner className="w-3.5 h-3.5" /> : null}
                {t('mb.use')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
