import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GlobeLock, LayoutGrid, Library, List, Play, Plus, Search, X } from 'lucide-react';
import { useArchive } from '../context/Archive.jsx';
import { usePlayer } from '../context/Player.jsx';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { FORMATS, cx, fmtDur, yearOf } from '../lib/format.js';
import { Cover, Empty, FormatIcon, Spinner, StatusDot } from '../components/ui.jsx';

const STATUSES = ['red', 'yellow', 'green'];

export default function Catalog() {
  const t = useT();
  const { releases, error } = useArchive();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(() => localStorage.getItem('runout.view') || 'grid');
  const q = params.get('q') || '';
  const format = params.get('format') || '';
  const status = params.get('status') || '';
  const offline = params.get('offline') === '1';
  const sort = params.get('sort') || 'code';

  const setParam = (k, v) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const counts = useMemo(() => {
    const c = { red: 0, yellow: 0, green: 0 };
    for (const r of releases || []) c[r.status]++;
    return c;
  }, [releases]);

  const list = useMemo(() => {
    if (!releases) return [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = releases.filter(
      (r) =>
        (!format || r.format === format) &&
        (!status || r.status === status) &&
        (!offline || r.notOnline) &&
        words.every((w) => r.haystack.includes(w)),
    );
    const by = {
      code: (a, b) => a.seq - b.seq,
      artist: (a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title),
      year: (a, b) => (yearOf(a) || 9999) - (yearOf(b) || 9999) || a.seq - b.seq,
      recent: (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
    };
    return out.sort(by[sort] || by.code);
  }, [releases, q, format, status, offline, sort]);

  const switchView = (v) => {
    setView(v);
    localStorage.setItem('runout.view', v);
  };

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-end gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('cat.title')}</h1>
          <p className="text-sm text-dim mt-1">{t('cat.subtitle')}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setParam('status', status === s ? '' : s)}
              className={cx('chip h-8', status === s && 'border-accent/60 bg-accent/10 text-ink')}
              title={t(`status.${s}.hint`)}
            >
              <StatusDot status={s} />
              <span className="hidden sm:inline">{t(`status.${s}`)}</span>
              <span className="font-mono text-[11px] text-faint">{counts[s]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="panel p-2.5 mb-5 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input className="input pl-9 pr-8" placeholder={t('cat.search')} value={q} onChange={(e) => setParam('q', e.target.value)} />
          {q && (
            <button className="absolute right-2 top-1/2 -translate-y-1/2 text-faint hover:text-ink" onClick={() => setParam('q', '')}>
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <select className="input w-auto" value={format} onChange={(e) => setParam('format', e.target.value)}>
          <option value="">{t('cat.allFormats')}</option>
          {FORMATS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <select className="input w-auto" value={sort} onChange={(e) => setParam('sort', e.target.value === 'code' ? '' : e.target.value)}>
          {['code', 'artist', 'year', 'recent'].map((s) => (
            <option key={s} value={s}>
              {t(`cat.sort.${s}`)}
            </option>
          ))}
        </select>
        <label className={cx('chip h-9 cursor-pointer', offline && 'border-accent/60 bg-accent/10 text-ink')}>
          <input type="checkbox" className="sr-only" checked={offline} onChange={(e) => setParam('offline', e.target.checked ? '1' : '')} />
          <GlobeLock className="w-3.5 h-3.5" />
          {t('cat.onlyOffline')}
        </label>
        <div className="flex items-center h-9 p-0.5 rounded-lg border border-line bg-surface">
          {[
            ['grid', LayoutGrid],
            ['list', List],
          ].map(([v, Icon]) => (
            <button
              key={v}
              onClick={() => switchView(v)}
              className={cx('h-full w-8 rounded-md flex items-center justify-center', view === v ? 'bg-raised text-ink' : 'text-faint hover:text-ink')}
              title={t(`cat.${v}`)}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>

      {error && <div className="card p-4 text-sm text-risk mb-4">{error}</div>}
      {!releases ? (
        <div className="flex justify-center py-20 text-faint">
          <Spinner className="w-6 h-6" />
        </div>
      ) : !releases.length ? (
        <Empty
          icon={Library}
          action={
            <Link to="/new" className="btn btn-primary">
              <Plus className="w-4 h-4" />
              {t('nav.new')}
            </Link>
          }
        >
          {t('cat.emptyArchive')}
        </Empty>
      ) : !list.length ? (
        <Empty icon={Search}>{t('cat.empty')}</Empty>
      ) : view === 'grid' ? (
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {list.map((r) => (
            <ReleaseCard key={r.id} r={r} />
          ))}
        </div>
      ) : (
        <ReleaseTable list={list} />
      )}
    </div>
  );
}

function usePlaySummary() {
  const { playRelease } = usePlayer();
  const { toast } = useUI();
  return async (id) => {
    try {
      playRelease(await api.release(id));
    } catch (e) {
      toast(e.message, 'error');
    }
  };
}

function ReleaseCard({ r }) {
  const t = useT();
  const play = usePlaySummary();
  return (
    <Link to={`/release/${r.id}`} className="group block">
      <div className="relative" style={{ containerType: 'inline-size' }}>
        <Cover release={r} className="aspect-square w-full ring-1 ring-line group-hover:ring-accent/50 transition-all" />
        <div className="absolute top-2 left-2 flex items-center gap-1.5 px-1.5 h-6 rounded-md bg-black/65 backdrop-blur text-white">
          <StatusDot status={r.status} pulse />
          <span className="font-mono text-[10px] tracking-wider">{r.id}</span>
        </div>
        {r.notOnline && (
          <div className="absolute top-2 right-2 w-6 h-6 rounded-md bg-black/65 backdrop-blur text-white flex items-center justify-center" title={t('rel.notOnline')}>
            <GlobeLock className="w-3.5 h-3.5" />
          </div>
        )}
        {r.audioSeconds > 0 && (
          <button
            className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-accent text-accent-ink shadow-glow flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all"
            onClick={(e) => {
              e.preventDefault();
              play(r.id);
            }}
            title={t('rel.playAll')}
          >
            <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
          </button>
        )}
      </div>
      <div className="mt-2.5 px-0.5">
        <div className="font-semibold text-sm truncate group-hover:text-accent transition-colors">{r.artist || '—'}</div>
        <div className="text-sm text-dim truncate">{r.title}</div>
        <div className="flex items-center gap-1.5 mt-1 text-[11px] text-faint">
          <FormatIcon format={r.format} className="w-3.5 h-3.5" />
          <span className="truncate">{[r.format, r.year, r.city].filter(Boolean).join(' · ')}</span>
        </div>
      </div>
    </Link>
  );
}

function ReleaseTable({ list }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-faint border-b border-line">
            <th className="py-2.5 pl-4 pr-2 font-semibold">{t('cat.sort.code')}</th>
            <th className="py-2.5 px-2 font-semibold" />
            <th className="py-2.5 px-2 font-semibold">{t('f.artist')}</th>
            <th className="py-2.5 px-2 font-semibold">{t('f.title')}</th>
            <th className="py-2.5 px-2 font-semibold">{t('f.year')}</th>
            <th className="py-2.5 px-2 font-semibold">{t('f.city')}</th>
            <th className="py-2.5 px-2 font-semibold">{t('f.label')}</th>
            <th className="py-2.5 px-2 font-semibold">{t('f.format')}</th>
            <th className="py-2.5 px-2 font-semibold text-right">Audio</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-raised/60 cursor-pointer" onClick={() => navigate(`/release/${r.id}`)}>
              <td className="py-2 pl-4 pr-2 whitespace-nowrap">
                <span className="inline-flex items-center gap-2">
                  <StatusDot status={r.status} />
                  <span className="font-mono text-xs">{r.id}</span>
                </span>
              </td>
              <td className="py-2 px-2">
                <Cover release={r} className="w-9 h-9" rounded="rounded" />
              </td>
              <td className="py-2 px-2 font-medium">{r.artist}</td>
              <td className="py-2 px-2 text-dim">
                {r.title}
                {r.notOnline && <GlobeLock className="inline w-3 h-3 ml-1.5 text-faint" />}
              </td>
              <td className="py-2 px-2 text-dim font-mono text-xs">{r.year}</td>
              <td className="py-2 px-2 text-dim">{r.city}</td>
              <td className="py-2 px-2 text-dim">{r.label}</td>
              <td className="py-2 px-2 text-dim whitespace-nowrap">{r.format}</td>
              <td className="py-2 px-2 text-right font-mono text-xs text-faint">{r.audioSeconds ? fmtDur(r.audioSeconds) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
