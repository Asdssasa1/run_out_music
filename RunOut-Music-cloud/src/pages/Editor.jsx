import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bot, Disc3, History, ListMusic, Plus, Save, ScanText, Search, SlidersHorizontal, Sparkles, Trash2, Users } from 'lucide-react';
import { AiModal, BridgeModal, MusicBrainzModal, OcrModal } from '../components/AssistModals.jsx';
import TracklistEditor from '../components/TracklistEditor.jsx';
import { Field, Spinner } from '../components/ui.jsx';
import { useArchive } from '../context/Archive.jsx';
import { usePlayer } from '../context/Player.jsx';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { applyPatch } from '../lib/bridge.js';
import { CONDITIONS, FORMATS, cx, isSided, uid } from '../lib/format.js';

const EMPTY = {
  artist: '',
  title: '',
  year: '',
  country: '',
  city: '',
  label: '',
  catalogNumber: '',
  barcode: '',
  format: 'CD',
  mediaCondition: '',
  sleeveCondition: '',
  notOnline: true,
  genre: '',
  tags: [],
  mbid: '',
  matrix: { runout: '', masteringSid: '', mouldSid: '', plant: '' },
  credits: { members: [], producers: [], engineers: [], studios: [], designers: [] },
  story: { where: '', when: '', price: '', text: '' },
  ripLog: { source: '', stylus: '', adc: '', software: '', format: '', date: '', operator: '', notes: '' },
  sections: [{ id: uid(), name: 'CD', audio: null, tracks: [] }],
};

const NAV = [
  { id: 'basics', key: 'ed.basics', icon: Disc3 },
  { id: 'tracks', key: 'ed.tracklist', icon: ListMusic },
  { id: 'media', key: 'ed.media', icon: SlidersHorizontal },
  { id: 'credits', key: 'ed.credits', icon: Users },
  { id: 'story', key: 'ed.story', icon: History },
  { id: 'rip', key: 'ed.rip', icon: SlidersHorizontal },
];

/** comma-separated list input that keeps the user's typing intact */
function ListInput({ value, onChange, placeholder }) {
  const [text, setText] = useState((value || []).join(', '));
  useEffect(() => {
    const joined = (value || []).join(', ');
    setText((cur) => (cur.split(',').map((s) => s.trim()).filter(Boolean).join(', ') === joined ? cur : joined));
  }, [value]);
  return (
    <input
      className="input"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split(',').map((s) => s.trim()).filter(Boolean));
      }}
    />
  );
}

function Card({ id, title, icon: Icon, children, right }) {
  return (
    <section id={id} className="panel p-5 scroll-mt-24">
      <div className="flex items-center gap-2.5 mb-4">
        <Icon className="w-4 h-4 text-accent" />
        <h2 className="font-semibold">{title}</h2>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export default function Editor() {
  const { id } = useParams();
  const isNew = !id;
  const t = useT();
  const { toast } = useUI();
  const { refresh } = useArchive();
  const player = usePlayer();
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState(isNew ? structuredClone(EMPTY) : null);
  const [initial, setInitial] = useState(null);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [pendingScans, setPendingScans] = useState([]); // [{file, type}]
  const [pendingCaa, setPendingCaa] = useState(null);

  useEffect(() => {
    if (isNew) {
      const fresh = structuredClone(EMPTY);
      fresh.sections[0].id = uid();
      setDraft(fresh);
      setInitial(JSON.stringify(fresh));
      return;
    }
    api
      .release(id)
      .then((r) => {
        setDraft(r);
        setInitial(JSON.stringify(r));
      })
      .catch((e) => toast(e.message, 'error'));
  }, [id, isNew, toast]);

  // jump to #section when coming from the release page
  useEffect(() => {
    if (draft && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!draft]);

  const dirty = useMemo(() => draft && initial && JSON.stringify(draft) !== initial, [draft, initial]);
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (!draft) {
    return (
      <div className="flex justify-center py-24 text-faint">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const setIn = (group, k, v) => setDraft((d) => ({ ...d, [group]: { ...d[group], [k]: v } }));
  const setCredits = (k, v) => setDraft((d) => ({ ...d, credits: { ...d.credits, [k]: v } }));

  const applyAssist = (patch, opts = {}) => {
    setDraft((d) => applyPatch(d, patch, opts));
    if (opts.caa) setPendingCaa(opts.caa);
    toast(t('ed.applied'), 'success');
  };

  const applyTracks = (sections, mode) => {
    setDraft((d) => {
      const fresh = sections.map((s) => ({ ...s, id: uid(), audio: null, tracks: s.tracks.map((x) => ({ ...x, id: uid(), audio: null })) }));
      if (mode === 'append') {
        const keep = d.sections.filter((s) => s.tracks.length || s.audio);
        return { ...d, sections: [...keep, ...fresh] };
      }
      // replace keeps tracks that already carry audio files (never silently drop audio)
      const withAudio = d.sections
        .map((s) => ({ ...s, tracks: s.tracks.filter((x) => x.audio) }))
        .filter((s) => s.audio || s.tracks.length);
      return { ...d, sections: [...fresh, ...withAudio] };
    });
    // a vinyl / cassette layout also tells us the format family
    if (sections.some((s) => /^side/i.test(s.name)) && !isSided(draft.format)) set('format', 'Vinyl 12"');
    toast(t('ed.applied'), 'success');
  };

  const save = async () => {
    if (!draft.artist.trim() && !draft.title.trim()) {
      toast(t('ed.required'), 'error');
      document.getElementById('basics')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setSaving(true);
    try {
      let r = isNew ? await api.create(draft) : await api.update(id, draft);
      if (pendingScans.length) {
        r = await api.uploadScans(
          r.id,
          pendingScans.map((p) => p.file),
          { types: pendingScans.map((p) => p.type), makeCover: !r.coverId },
        );
      }
      if (pendingCaa) {
        try {
          r = (await api.importCaa(r.id, pendingCaa)).release;
        } catch (e) {
          toast(`Cover Art Archive: ${e.message}`, 'error');
        }
      }
      player.refreshRelease(r);
      await refresh();
      setInitial(JSON.stringify(draft));
      toast(t('common.saved'), 'success');
      navigate(`/release/${r.id}`);
    } catch (e) {
      toast(e.message, 'error');
    }
    setSaving(false);
  };

  const members = draft.credits.members;

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Link to={isNew ? '/' : `/release/${id}`} className="icon-btn">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{isNew ? t('ed.newTitle') : t('ed.editTitle', { id })}</h1>
          {!isNew && (
            <p className="text-sm text-dim">
              {draft.artist} — {draft.title}
            </p>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link to={isNew ? '/' : `/release/${id}`} className="btn btn-ghost">
            {t('common.cancel')}
          </Link>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? <Spinner /> : <Save className="w-4 h-4" />}
            {saving ? t('ed.saving') : isNew ? t('ed.saveCreate') : t('common.save')}
          </button>
        </div>
      </div>

      {/* --- recognition toolbar --- */}
      <div className="panel p-3 mb-6">
        <div className="section-title px-1 mb-2.5">{t('ed.assist')}</div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { k: 'ocr', icon: ScanText, title: t('ed.ocr'), sub: t('ed.ocr.sub'), level: '1' },
            { k: 'bridge', icon: Sparkles, title: t('ed.bridge'), sub: t('ed.bridge.sub'), level: '2' },
            { k: 'ai', icon: Bot, title: t('ed.ai'), sub: t('ed.ai.sub'), level: '3' },
            { k: 'mb', icon: Search, title: t('ed.mb'), sub: t('ed.mb.sub'), level: '⌁' },
          ].map((b) => (
            <button key={b.k} onClick={() => setModal(b.k)} className="group flex items-center gap-3 text-left rounded-lg border border-line bg-card hover:border-accent/50 hover:bg-accent/5 px-3 py-2.5 transition-colors">
              <span className="relative w-9 h-9 rounded-lg bg-accent/10 text-accent flex items-center justify-center shrink-0">
                <b.icon className="w-4 h-4" />
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-raised border border-line text-[9px] font-mono flex items-center justify-center text-dim">{b.level}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium truncate group-hover:text-accent">{b.title}</span>
                <span className="block text-[11px] text-faint truncate">{b.sub}</span>
              </span>
            </button>
          ))}
        </div>
        {(pendingScans.length > 0 || pendingCaa) && (
          <div className="flex flex-wrap gap-3 mt-3 px-1 text-[11px] text-accent">
            {pendingScans.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                {t('ed.pendingScans', { n: pendingScans.length })}
                <button className="text-faint hover:text-risk" onClick={() => setPendingScans([])}>
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            )}
            {pendingCaa && (
              <span className="inline-flex items-center gap-1.5">
                {t('ed.pendingCaa')}
                <button className="text-faint hover:text-risk" onClick={() => setPendingCaa(null)}>
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[180px_1fr]">
        <nav className="hidden lg:block">
          <div className="sticky top-24 space-y-0.5">
            {NAV.map((n) => (
              <a key={n.id} href={`#${n.id}`} className="flex items-center gap-2.5 h-9 px-3 rounded-lg text-sm text-dim hover:text-ink hover:bg-raised">
                <n.icon className="w-4 h-4" />
                {t(n.key)}
              </a>
            ))}
          </div>
        </nav>

        <div className="space-y-6 min-w-0">
          <Card id="basics" title={t('ed.basics')} icon={Disc3}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('f.artist')}>
                <input className="input" value={draft.artist} onChange={(e) => set('artist', e.target.value)} autoFocus={isNew} />
              </Field>
              <Field label={t('f.title')}>
                <input className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-4 mt-4">
              <Field label={t('f.year')}>
                <input className="input font-mono" value={draft.year} onChange={(e) => set('year', e.target.value)} placeholder="1992" />
              </Field>
              <Field label={t('f.city')}>
                <input className="input" value={draft.city} onChange={(e) => set('city', e.target.value)} placeholder="Fulda" />
              </Field>
              <Field label={t('f.country')}>
                <input className="input" value={draft.country} onChange={(e) => set('country', e.target.value)} placeholder="Germany" />
              </Field>
              <Field label={t('f.format')}>
                <select className="input" value={draft.format} onChange={(e) => set('format', e.target.value)}>
                  {FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3 mt-4">
              <Field label={t('f.label')}>
                <input className="input" value={draft.label} onChange={(e) => set('label', e.target.value)} />
              </Field>
              <Field label={t('f.catalogNumber')}>
                <input className="input font-mono" value={draft.catalogNumber} onChange={(e) => set('catalogNumber', e.target.value)} />
              </Field>
              <Field label={t('f.barcode')}>
                <input className="input font-mono" value={draft.barcode} onChange={(e) => set('barcode', e.target.value)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-4 mt-4">
              <Field as="div" label={t('f.mediaCondition')}>
                <ConditionPicker value={draft.mediaCondition} onChange={(v) => set('mediaCondition', v)} />
              </Field>
              <Field as="div" label={t('f.sleeveCondition')}>
                <ConditionPicker value={draft.sleeveCondition} onChange={(v) => set('sleeveCondition', v)} />
              </Field>
              <Field label={t('f.genre')}>
                <input className="input" value={draft.genre} onChange={(e) => set('genre', e.target.value)} />
              </Field>
              <Field label={t('f.tags')} hint={t('f.tags.hint')}>
                <ListInput value={draft.tags} onChange={(v) => set('tags', v)} />
              </Field>
            </div>
            <label className="mt-5 flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 cursor-pointer">
              <input type="checkbox" checked={draft.notOnline} onChange={(e) => set('notOnline', e.target.checked)} className="w-4 h-4" />
              <span className="text-sm">{t('f.notOnline')}</span>
            </label>
          </Card>

          <Card id="tracks" title={t('ed.tracklist')} icon={ListMusic}>
            <TracklistEditor sections={draft.sections} format={draft.format} onChange={(s) => set('sections', s)} />
          </Card>

          <Card id="media" title={t('ed.media')} icon={SlidersHorizontal}>
            <Field label={t('f.runout')} hint={t('f.runout.hint')}>
              <textarea className="input font-mono text-[13px]" rows={3} value={draft.matrix.runout} onChange={(e) => setIn('matrix', 'runout', e.target.value)} placeholder="DPT-007 01 ★ 1A3" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3 mt-4">
              <Field label={t('f.masteringSid')}>
                <input className="input font-mono" value={draft.matrix.masteringSid} onChange={(e) => setIn('matrix', 'masteringSid', e.target.value)} placeholder="IFPI L…" />
              </Field>
              <Field label={t('f.mouldSid')}>
                <input className="input font-mono" value={draft.matrix.mouldSid} onChange={(e) => setIn('matrix', 'mouldSid', e.target.value)} placeholder="IFPI …" />
              </Field>
              <Field label={t('f.plant')}>
                <input className="input" value={draft.matrix.plant} onChange={(e) => setIn('matrix', 'plant', e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card id="credits" title={t('ed.credits')} icon={Users}>
            <span className="field-label">{t('f.members')}</span>
            <div className="space-y-2">
              {members.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className="input flex-1"
                    placeholder={t('f.memberName')}
                    value={m.name}
                    onChange={(e) => setCredits('members', members.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <input
                    className="input flex-1"
                    placeholder={t('f.memberRole')}
                    value={m.role}
                    onChange={(e) => setCredits('members', members.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))}
                  />
                  <button className="icon-btn hover:text-risk" onClick={() => setCredits('members', members.filter((_, j) => j !== i))}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button className="btn btn-sm btn-ghost text-dim" onClick={() => setCredits('members', [...members, { name: '', role: '' }])}>
                <Plus className="w-3.5 h-3.5" /> {t('common.add')}
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 mt-4">
              {['producers', 'engineers', 'studios', 'designers'].map((k) => (
                <Field key={k} label={t(`f.${k}`)} hint={t('f.tags.hint')}>
                  <ListInput value={draft.credits[k]} onChange={(v) => setCredits(k, v)} placeholder={k === 'studios' ? 'Tonstudio Fulda' : ''} />
                </Field>
              ))}
            </div>
          </Card>

          <Card id="story" title={t('ed.story')} icon={History}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t('f.storyWhere')}>
                <input className="input" value={draft.story.where} onChange={(e) => setIn('story', 'where', e.target.value)} />
              </Field>
              <Field label={t('f.storyWhen')}>
                <input className="input" value={draft.story.when} onChange={(e) => setIn('story', 'when', e.target.value)} placeholder="2019-05" />
              </Field>
              <Field label={t('f.storyPrice')}>
                <input className="input" value={draft.story.price} onChange={(e) => setIn('story', 'price', e.target.value)} />
              </Field>
            </div>
            <Field label={t('f.storyText')} className="mt-4">
              <textarea className="input" rows={6} value={draft.story.text} onChange={(e) => setIn('story', 'text', e.target.value)} placeholder={t('f.storyText.ph')} />
            </Field>
          </Card>

          <Card id="rip" title={t('ed.rip')} icon={SlidersHorizontal}>
            <div className="grid gap-4 sm:grid-cols-2">
              {['source', 'stylus', 'adc', 'software'].map((k) => (
                <Field key={k} label={t(`f.rip.${k}`)}>
                  <input className="input" value={draft.ripLog[k]} onChange={(e) => setIn('ripLog', k, e.target.value)} />
                </Field>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-3 mt-4">
              <Field label={t('f.rip.format')}>
                <input className="input font-mono" list="rip-formats" value={draft.ripLog.format} onChange={(e) => setIn('ripLog', 'format', e.target.value)} placeholder="24-bit / 96 kHz WAV" />
                <datalist id="rip-formats">
                  {['24-bit / 96 kHz WAV', '24-bit / 96 kHz FLAC', '24-bit / 192 kHz FLAC', '16-bit / 44.1 kHz FLAC', '16-bit / 44.1 kHz WAV', 'MP3 320 kbps'].map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </Field>
              <Field label={t('f.rip.date')}>
                <input type="date" className="input font-mono" value={draft.ripLog.date} onChange={(e) => setIn('ripLog', 'date', e.target.value)} />
              </Field>
              <Field label={t('f.rip.operator')}>
                <input className="input" value={draft.ripLog.operator} onChange={(e) => setIn('ripLog', 'operator', e.target.value)} />
              </Field>
            </div>
            <Field label={t('f.rip.notes')} className="mt-4">
              <textarea className="input" rows={4} value={draft.ripLog.notes} onChange={(e) => setIn('ripLog', 'notes', e.target.value)} placeholder={t('f.rip.notes.ph')} />
            </Field>
          </Card>

          <div className="flex justify-end gap-2">
            <Link to={isNew ? '/' : `/release/${id}`} className="btn btn-ghost">
              {t('common.cancel')}
            </Link>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? <Spinner /> : <Save className="w-4 h-4" />}
              {isNew ? t('ed.saveCreate') : t('common.save')}
            </button>
          </div>
        </div>
      </div>

      {modal === 'ocr' && (
        <OcrModal
          onClose={() => setModal(null)}
          onApplyTracks={applyTracks}
          onHint={(field, value) => {
            if (field === 'masteringSid' || field === 'mouldSid') setIn('matrix', field, value);
            else if (field === 'tags') set('tags', [...new Set([...draft.tags, value])]);
            else set(field, value);
            toast(`${t(`f.${field}`)}: ${value}`, 'success');
          }}
          onKeepPhoto={(file) => setPendingScans((p) => [...p, { file, type: 'back' }])}
        />
      )}
      {modal === 'bridge' && <BridgeModal onClose={() => setModal(null)} onApply={applyAssist} />}
      {modal === 'ai' && (
        <AiModal
          onClose={() => setModal(null)}
          onApply={applyAssist}
          onKeepPhotos={(files) => setPendingScans((p) => [...p, ...files.map((file, i) => ({ file, type: i === 0 ? 'front' : 'other' }))])}
        />
      )}
      {modal === 'mb' && <MusicBrainzModal draft={draft} onClose={() => setModal(null)} onApply={applyAssist} />}
    </div>
  );
}

function ConditionPicker({ value, onChange }) {
  return (
    <div className="flex h-9 rounded-lg border border-line bg-surface p-0.5">
      {CONDITIONS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(value === c ? '' : c)}
          className={cx('flex-1 rounded-md text-xs font-mono font-semibold transition-colors', value === c ? 'bg-accent text-accent-ink' : 'text-faint hover:text-ink hover:bg-raised')}
          title="Goldmine"
        >
          {c}
        </button>
      ))}
    </div>
  );
}
