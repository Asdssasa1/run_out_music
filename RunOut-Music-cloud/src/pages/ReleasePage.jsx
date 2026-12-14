import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpenText,
  Disc3,
  FileArchive,
  GlobeLock,
  History,
  ListMusic,
  Pencil,
  Play,
  Printer,
  ScrollText,
  SlidersHorizontal,
  Trash2,
  Wand2,
} from 'lucide-react';
import Booklet from '../components/Booklet.jsx';
import LabelModal from '../components/LabelModal.jsx';
import Lightbox from '../components/Lightbox.jsx';
import TracklistView from '../components/TracklistView.jsx';
import { Checklist, Cover, Empty, EntityChip, EntityLink, FormatIcon, Spinner, StatusPill } from '../components/ui.jsx';
import { useArchive } from '../context/Archive.jsx';
import { usePlayer } from '../context/Player.jsx';
import { useSettings } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { allTracks, audioTech, cx, fmtBytes, fmtDur } from '../lib/format.js';

const TABS = [
  { id: 'tracks', key: 'rel.tab.tracks', icon: ListMusic },
  { id: 'booklet', key: 'rel.tab.booklet', icon: BookOpenText },
  { id: 'details', key: 'rel.tab.details', icon: Disc3 },
  { id: 'rip', key: 'rel.tab.rip', icon: SlidersHorizontal },
  { id: 'story', key: 'rel.tab.story', icon: History },
];

export default function ReleasePage() {
  const { id } = useParams();
  const { t, lang } = useSettings();
  const { refresh } = useArchive();
  const { toast, confirm } = useUI();
  const player = usePlayer();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [release, setRelease] = useState(null);
  const [error, setError] = useState(null);
  const [labelOpen, setLabelOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [coverOpen, setCoverOpen] = useState(null);
  const tab = params.get('tab') || 'tracks';

  useEffect(() => {
    let alive = true;
    setRelease(null);
    setError(null);
    api
      .release(id)
      .then((r) => alive && setRelease(r))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [id]);

  const apply = (r) => {
    setRelease(r);
    player.refreshRelease(r);
    refresh();
  };

  const counts = useMemo(() => {
    if (!release) return {};
    return {
      tracks: allTracks(release).length,
      booklet: release.scans.length,
    };
  }, [release]);

  if (error) {
    return (
      <Empty icon={Disc3} action={<Link to="/" className="btn">{t('common.back')}</Link>}>
        {t('rel.notFound')} ({id})
      </Empty>
    );
  }
  if (!release) {
    return (
      <div className="flex justify-center py-24 text-faint">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }

  const playable = release.sections.some((s) => s.audio || s.tracks.some((x) => x.audio));
  const isThisPlaying = player.current?.releaseId === release.id;

  const exportZip = async () => {
    setExporting(true);
    try {
      await api.exportZip(release.id);
    } catch (e) {
      toast(e.message, 'error');
    }
    setExporting(false);
  };

  const remove = async () => {
    if (!(await confirm(t('rel.deleteConfirm', { id: release.id }), { danger: true }))) return;
    try {
      await api.remove(release.id);
      await refresh();
      navigate('/');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const meta = [
    release.year && <span key="y" className="font-mono">{release.year}</span>,
    (release.city || release.country) && (
      <span key="c">
        <EntityLink type="city" name={release.city} />
        {release.city && release.country ? ', ' : ''}
        {release.country}
      </span>
    ),
    release.label && <EntityLink key="l" type="label" name={release.label} />,
    release.catalogNumber && <span key="n" className="font-mono">{release.catalogNumber}</span>,
  ].filter(Boolean);

  const coverIdx = release.scans.findIndex((s) => s.id === release.coverId);

  return (
    <div className="animate-fade-in">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-faint hover:text-ink mb-4">
        <ArrowLeft className="w-3.5 h-3.5" /> {t('nav.catalog')}
      </Link>

      {/* ---------- hero ---------- */}
      <div className="grid gap-6 lg:grid-cols-[minmax(220px,300px)_1fr] xl:grid-cols-[300px_1fr_280px] items-start">
        <div className="relative" style={{ containerType: 'inline-size' }}>
          <Cover
            release={release}
            className={cx('aspect-square w-full shadow-2xl ring-1 ring-line', coverIdx >= 0 && 'cursor-zoom-in')}
            rounded="rounded-xl"
            onClick={() => coverIdx >= 0 && setCoverOpen(coverIdx)}
          />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="font-mono text-xs font-semibold tracking-widest px-2 h-6 inline-flex items-center rounded-md bg-raised border border-line">{release.id}</span>
            <StatusPill status={release.status} />
            {release.notOnline && (
              <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-accent/40 bg-accent/10 text-[11px] font-semibold uppercase tracking-wide text-accent">
                <GlobeLock className="w-3.5 h-3.5" /> {t('rel.notOnline')}
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">{release.title || '—'}</h1>
          <div className="text-xl text-dim mt-1">
            <EntityLink type="artist" name={release.artist} />
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-4 text-sm text-dim">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <FormatIcon format={release.format} />
              {release.format}
            </span>
            {meta.map((m, i) => (
              <span key={i} className="inline-flex items-center gap-2">
                <span className="text-faint">·</span>
                {m}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            {(release.mediaCondition || release.sleeveCondition) && (
              <span className="chip h-6 cursor-default hover:bg-surface hover:text-dim hover:border-line" title="Goldmine">
                {t('rel.condition')}: {release.mediaCondition && `${t('rel.media')} ${release.mediaCondition}`}
                {release.mediaCondition && release.sleeveCondition && ' / '}
                {release.sleeveCondition && `${t('rel.sleeve')} ${release.sleeveCondition}`}
              </span>
            )}
            {release.genre && <Link to={`/?q=${encodeURIComponent(release.genre)}`} className="chip h-6">{release.genre}</Link>}
            {release.tags.map((tag) => (
              <Link key={tag} to={`/?q=${encodeURIComponent(tag)}`} className="chip h-6">
                #{tag}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-6">
            <button
              className="btn btn-primary"
              disabled={!playable}
              onClick={() => (isThisPlaying ? player.toggle() : player.playRelease(release))}
            >
              <Play className="w-4 h-4" fill="currentColor" />
              {t('rel.playAll')}
              {release.audioSeconds > 0 && <span className="font-mono text-xs opacity-75">{fmtDur(release.audioSeconds)}</span>}
            </button>
            <Link to={`/release/${release.id}/edit`} className="btn">
              <Pencil className="w-4 h-4" /> {t('common.edit')}
            </Link>
            <button className="btn" onClick={() => setLabelOpen(true)}>
              <Printer className="w-4 h-4" /> <span className="hidden sm:inline">{t('rel.printLabel')}</span>
            </button>
            <button className="btn" onClick={exportZip} disabled={exporting}>
              {exporting ? <Spinner className="w-4 h-4" /> : <FileArchive className="w-4 h-4" />}{' '}
              <span className="hidden sm:inline">{t('rel.export')}</span>
            </button>
            <button className="icon-btn hover:text-risk" onClick={remove} title={t('rel.delete')}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[11px] text-faint mt-4">
            {t('rel.created', { date: new Date(release.createdAt).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB') })}
          </div>
        </div>

        <aside className="panel p-4 lg:col-span-2 xl:col-span-1">
          <div className="flex items-center gap-2 mb-1">
            <StatusPill status={release.status} />
          </div>
          <p className="text-xs text-dim mt-2 mb-3 leading-relaxed">{t(`status.${release.status}.hint`)}</p>
          <div className="section-title mb-2">{t('check.title')}</div>
          <Checklist checklist={release.checklist} />
        </aside>
      </div>

      {/* ---------- tabs ---------- */}
      <div className="mt-8 border-b border-line flex items-center gap-6 overflow-x-auto">
        {TABS.map(({ id: tid, key, icon: Icon }) => (
          <button
            key={tid}
            className={cx('tab inline-flex items-center gap-2', tab === tid && 'tab-active')}
            onClick={() => {
              const p = new URLSearchParams(params);
              if (tid === 'tracks') p.delete('tab');
              else p.set('tab', tid);
              setParams(p, { replace: true });
            }}
          >
            <Icon className="w-4 h-4" />
            {t(key)}
            {counts[tid] !== undefined && <span className="text-[10px] font-mono text-faint">{counts[tid]}</span>}
          </button>
        ))}
      </div>

      <div className="pt-6">
        {tab === 'tracks' && <TracklistView release={release} onChange={apply} />}
        {tab === 'booklet' && <Booklet release={release} onChange={apply} />}
        {tab === 'details' && <DetailsTab release={release} />}
        {tab === 'rip' && <RipTab release={release} onChange={apply} />}
        {tab === 'story' && <StoryTab release={release} />}
      </div>

      {labelOpen && <LabelModal release={release} onClose={() => setLabelOpen(false)} />}
      {coverOpen !== null && <Lightbox scans={release.scans} index={coverOpen} onIndex={setCoverOpen} onClose={() => setCoverOpen(null)} />}
    </div>
  );
}

function Def({ label, children, mono = false }) {
  if (!children || (Array.isArray(children) && !children.filter(Boolean).length)) return null;
  return (
    <div className="py-2.5 grid grid-cols-[minmax(120px,200px)_1fr] gap-4 border-b border-line/60 last:border-0">
      <dt className="text-xs text-faint pt-0.5">{label}</dt>
      <dd className={cx('text-sm min-w-0 break-words', mono && 'font-mono text-[13px]')}>{children}</dd>
    </div>
  );
}

function EditHint({ release, section }) {
  const { t } = useSettings();
  return (
    <Link to={`/release/${release.id}/edit#${section}`} className="btn btn-sm">
      <Pencil className="w-3.5 h-3.5" /> {t('common.edit')}
    </Link>
  );
}

function DetailsTab({ release }) {
  const { t } = useSettings();
  const m = release.matrix;
  const c = release.credits;
  const hasMatrix = m.runout || m.masteringSid || m.mouldSid || m.plant || release.barcode;
  const hasCredits = c.members.length || c.producers.length || c.engineers.length || c.studios.length || c.designers.length;
  if (!hasMatrix && !hasCredits) {
    return <Empty icon={Disc3} action={<EditHint release={release} section="media" />}>{t('rel.detailsEmpty')}</Empty>;
  }
  const chips = (type, names, role) => (names.length ? <div className="flex flex-wrap gap-1.5">{names.map((n) => <EntityChip key={n} type={type} name={n} role={role} />)}</div> : null);
  return (
    <div className="grid gap-5 xl:grid-cols-2 items-start">
      <section className="panel p-5">
        <div className="flex items-center mb-3">
          <h3 className="section-title">{t('rel.matrix')}</h3>
          <div className="ml-auto">
            <EditHint release={release} section="media" />
          </div>
        </div>
        <dl>
          <Def label={t('f.runout')}>
            {m.runout && <pre className="font-mono text-[13px] whitespace-pre-wrap leading-relaxed bg-surface border border-line rounded-lg px-3 py-2">{m.runout}</pre>}
          </Def>
          <Def label={t('f.masteringSid')} mono>{m.masteringSid}</Def>
          <Def label={t('f.mouldSid')} mono>{m.mouldSid}</Def>
          <Def label={t('f.plant')}>{m.plant && <EntityChip type="plant" name={m.plant} />}</Def>
          <Def label={t('f.barcode')} mono>{release.barcode}</Def>
          <Def label="MusicBrainz">
            {release.mbid && (
              <a className="text-accent hover:underline font-mono text-xs" href={`https://musicbrainz.org/release/${release.mbid}`} target="_blank" rel="noreferrer">
                {release.mbid}
              </a>
            )}
          </Def>
        </dl>
      </section>

      <section className="panel p-5">
        <div className="flex items-center mb-3">
          <h3 className="section-title">{t('rel.credits')}</h3>
          <div className="ml-auto">
            <EditHint release={release} section="credits" />
          </div>
        </div>
        <dl>
          <Def label={t('f.members')}>
            {c.members.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {c.members.map((mem) => (
                  <EntityChip key={mem.name + mem.role} type="person" name={mem.name} role={mem.role} />
                ))}
              </div>
            )}
          </Def>
          <Def label={t('f.producers')}>{chips('person', c.producers)}</Def>
          <Def label={t('f.engineers')}>{chips('person', c.engineers)}</Def>
          <Def label={t('f.studios')}>{chips('studio', c.studios)}</Def>
          <Def label={t('f.designers')}>{chips('person', c.designers)}</Def>
        </dl>
      </section>
    </div>
  );
}

function RipTab({ release, onChange }) {
  const { t } = useSettings();
  const { toast } = useUI();
  const rl = release.ripLog;
  const files = [
    ...release.sections.filter((s) => s.audio).map((s) => ({ label: `${s.name} (${t('rel.sideFile')})`, a: s.audio })),
    ...allTracks(release)
      .filter((x) => x.audio)
      .map((x) => ({ label: `${x.position} ${x.title}`, a: x.audio })),
  ];
  const hasLog = Object.values(rl).some(Boolean);

  const autofill = async () => {
    const techs = files.map((f) => audioTech(f.a)).filter(Boolean);
    const common = techs.sort((a, b) => techs.filter((x) => x === b).length - techs.filter((x) => x === a).length)[0] || '';
    const dates = files.map((f) => f.a.uploadedAt).filter(Boolean).sort();
    try {
      onChange(
        await api.update(release.id, {
          ripLog: { ...rl, format: rl.format || common, date: rl.date || (dates[0] || '').slice(0, 10) },
        }),
      );
      toast(t('common.saved'), 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1fr] items-start">
      <section className="panel p-5">
        <div className="flex items-center gap-2 mb-3">
          <h3 className="section-title">{t('rel.tab.rip')}</h3>
          <div className="ml-auto flex gap-2">
            {files.length > 0 && (
              <button className="btn btn-sm" onClick={autofill}>
                <Wand2 className="w-3.5 h-3.5" /> {t('rel.autoRip')}
              </button>
            )}
            <EditHint release={release} section="rip" />
          </div>
        </div>
        {!hasLog ? (
          <p className="text-sm text-faint py-6 text-center">{t('rel.ripEmpty')}</p>
        ) : (
          <dl>
            <Def label={t('f.rip.source')}>{rl.source}</Def>
            <Def label={t('f.rip.stylus')}>{rl.stylus}</Def>
            <Def label={t('f.rip.adc')}>{rl.adc}</Def>
            <Def label={t('f.rip.software')}>{rl.software}</Def>
            <Def label={t('f.rip.format')} mono>{rl.format}</Def>
            <Def label={t('f.rip.date')} mono>{rl.date}</Def>
            <Def label={t('f.rip.operator')}>{rl.operator}</Def>
            <Def label={t('f.rip.notes')}>{rl.notes && <p className="whitespace-pre-wrap leading-relaxed text-dim">{rl.notes}</p>}</Def>
          </dl>
        )}
      </section>

      <section className="panel p-5">
        <h3 className="section-title mb-3">{t('rel.tech')}</h3>
        {!files.length ? (
          <p className="text-sm text-faint py-6 text-center">—</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {files.map((f) => (
              <li key={f.a.file} className="py-2.5 flex items-center gap-3">
                <ScrollText className="w-4 h-4 text-faint shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm truncate">{f.label}</div>
                  <div className="text-[11px] text-faint truncate" title={f.a.originalName}>
                    {f.a.originalName}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[11px] text-dim">{audioTech(f.a)}</div>
                  <div className="font-mono text-[10px] text-faint">
                    {fmtDur(f.a.duration)} · {fmtBytes(f.a.size)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StoryTab({ release }) {
  const { t } = useSettings();
  const s = release.story;
  if (!s.text && !s.where && !s.when && !s.price) {
    return <Empty icon={History} action={<EditHint release={release} section="story" />}>{t('rel.storyEmpty')}</Empty>;
  }
  return (
    <section className="panel p-6 max-w-3xl">
      <div className="flex items-start gap-6 flex-wrap">
        {[
          ['f.storyWhere', s.where],
          ['f.storyWhen', s.when],
          ['f.storyPrice', s.price],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <div className="field-label">{t(k)}</div>
              <div className="text-sm">{v}</div>
            </div>
          ))}
        <div className="ml-auto">
          <EditHint release={release} section="story" />
        </div>
      </div>
      {s.text && <p className="mt-5 text-[15px] leading-7 text-dim whitespace-pre-wrap">{s.text}</p>}
    </section>
  );
}
