import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlobeLock, ShieldAlert } from 'lucide-react';
import { Cover, Empty, FormatIcon, Spinner, StatusDot } from '../components/ui.jsx';
import { useArchive } from '../context/Archive.jsx';
import { useT } from '../context/Settings.jsx';
import { api } from '../lib/api.js';
import { entityLink } from '../lib/format.js';

const nf = new Intl.NumberFormat();

/** Fills gaps of an ordered axis with zero values so distances stay honest. */
function continuous(points, step) {
  if (!points.length) return [];
  const map = new Map(points.map((p) => [p.key, p.count]));
  const min = Math.min(...map.keys());
  const max = Math.max(...map.keys());
  if ((max - min) / step > 40) return points;
  const out = [];
  for (let k = min; k <= max; k += step) out.push({ key: k, count: map.get(k) || 0 });
  return out;
}

/** Lightweight hover tooltip anchored inside a relatively positioned chart container. */
function useTip() {
  const [tip, setTip] = useState(null);
  const ref = useRef(null);
  const show = (e, content) => {
    const r = ref.current.getBoundingClientRect();
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, content });
  };
  const node = tip && (
    <div
      className="absolute z-10 pointer-events-none -translate-x-1/2 -translate-y-full -mt-3 px-2.5 py-1.5 rounded-md bg-raised border border-line shadow-xl text-xs whitespace-nowrap"
      style={{ left: tip.x, top: tip.y - 10 }}
    >
      {tip.content}
    </div>
  );
  return { ref, show, hide: () => setTip(null), node };
}

function Card({ title, children, className = '' }) {
  return (
    <section className={`panel p-5 ${className}`}>
      <h2 className="text-sm font-semibold mb-4">{title}</h2>
      {children}
    </section>
  );
}

function StatTile({ label, value, sub }) {
  return (
    <div className="panel px-4 py-3.5">
      <div className="text-xs text-dim">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
      {sub && <div className="text-[11px] text-faint mt-0.5">{sub}</div>}
    </div>
  );
}

/** Tall segmented bar: one whole (the collection) split into the 3 pipeline states. */
function PipelineBar({ pipeline, total }) {
  const t = useT();
  const tip = useTip();
  const parts = ['red', 'yellow', 'green'].map((k) => ({ k, n: pipeline[k] || 0 })).filter((p) => p.n > 0);
  const ink = { red: '#ffffff', yellow: '#0b0b0b', green: '#0b0b0b' };
  return (
    <div>
      <div ref={tip.ref} className="relative">
        <div className="flex gap-[2px] h-7" role="img" aria-label={parts.map((p) => `${t(`status.${p.k}`)}: ${p.n}`).join(', ')}>
          {parts.map((p) => {
            const share = Math.round((p.n / total) * 100);
            return (
              <div
                key={p.k}
                className="h-full rounded flex items-center px-2 text-xs font-semibold overflow-visible"
                style={{ width: `${(p.n / total) * 100}%`, background: `rgb(var(--${p.k === 'red' ? 'risk' : p.k === 'yellow' ? 'work' : 'safe'}))`, color: ink[p.k] }}
                onMouseMove={(e) => tip.show(e, `${t(`status.${p.k}`)} · ${p.n} (${share}%)`)}
                onMouseLeave={tip.hide}
              >
                {p.n / total >= 0.12 && <span>{share}%</span>}
              </div>
            );
          })}
        </div>
        {tip.node}
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {['red', 'yellow', 'green'].map((k) => (
          <li key={k} className="flex items-start gap-2.5">
            <StatusDot status={k} size={14} className="mt-0.5" />
            <div>
              <div className="text-sm">
                {t(`status.${k}`)} <span className="font-semibold ml-1">{pipeline[k] || 0}</span>
              </div>
              <div className="text-[11px] text-faint leading-snug">{t(`status.${k}.hint`)}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Columns for magnitude over an ordered axis (decades / years). Single series → no legend. */
function Columns({ data, label }) {
  const tip = useTip();
  const max = Math.max(1, ...data.map((d) => d.count));
  const H = 160;
  return (
    <div ref={tip.ref} className="relative">
      <div className="flex items-end gap-1 border-b border-line" style={{ height: H + 22 }}>
        {data.map((d) => (
          <div
            key={d.label}
            className="flex-1 h-full flex flex-col justify-end items-center cursor-default group"
            onMouseMove={(e) => tip.show(e, `${label(d)} · ${d.count}`)}
            onMouseLeave={tip.hide}
          >
            <span className="text-[11px] text-dim mb-1 tabular-nums">{d.count}</span>
            <div className="w-full max-w-[24px] rounded-t bg-accent group-hover:opacity-80 transition-opacity" style={{ height: Math.max(2, (d.count / max) * H) }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1 mt-1.5">
        {data.map((d) => (
          <div key={d.label} className="flex-1 text-center text-[11px] text-faint tabular-nums truncate">
            {d.label}
          </div>
        ))}
      </div>
      {tip.node}
    </div>
  );
}

/** Ranked horizontal bars (meter list): name · bar · figure, one hue, largest first. */
function RankedBars({ items, linkType, icon }) {
  const t = useT();
  if (!items.length) return <p className="text-sm text-faint">{t('dash.empty')}</p>;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.name} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3">
          <span className="text-sm truncate flex items-center gap-1.5" title={i.name}>
            {icon?.(i.name)}
            {linkType ? (
              <Link to={entityLink(linkType, i.name)} className="truncate hover:text-accent">
                {i.name}
              </Link>
            ) : (
              <span className="truncate">{i.name}</span>
            )}
          </span>
          <span className="h-2.5 rounded-r bg-raised overflow-hidden" title={`${i.name}: ${i.count}`}>
            <span className="block h-full rounded-r bg-accent" style={{ width: `${(i.count / max) * 100}%` }} />
          </span>
          <span className="text-sm text-right tabular-nums">{i.count}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const t = useT();
  const { releases } = useArchive();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.stats().then(setStats).catch((e) => setError(e.message));
  }, [releases]);

  if (error) return <div className="card p-4 text-risk text-sm">{error}</div>;
  if (!stats) {
    return (
      <div className="flex justify-center py-24 text-faint">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }

  const { totals, pipeline } = stats;
  const uh = Math.floor(totals.uniqueAudioSeconds / 3600);
  const um = Math.floor((totals.uniqueAudioSeconds % 3600) / 60);
  const fmtH = (s) => t('dash.hours', { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60) });
  const useYears = stats.decades.length < 3;
  const timeline = continuous(
    useYears ? stats.years.map((y) => ({ key: Number(y.name), count: y.count })) : stats.decades.map((d) => ({ key: d.decade, count: d.count })),
    useYears ? 1 : 10,
  ).map((d) => ({ label: useYears ? String(d.key) : `${d.key}s`, count: d.count }));
  const formats = stats.formats.filter((f) => f.count > 0).sort((a, b) => b.count - a.count);

  return (
    <div className="animate-fade-in space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('dash.title')}</h1>
        <p className="text-sm text-dim mt-1">{t('dash.subtitle')}</p>
      </div>

      {!totals.releases ? (
        <Empty icon={ShieldAlert}>{t('cat.emptyArchive')}</Empty>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            {/* hero figure: the one number this view leads with */}
            <section className="panel p-6 relative overflow-hidden grain">
              <div className="flex items-center gap-2 text-sm text-dim">
                <GlobeLock className="w-4 h-4 text-accent" />
                {t('dash.unique')}
              </div>
              <div className="mt-3 flex items-baseline gap-3 flex-wrap">
                <span className="text-6xl font-extrabold tracking-tight">{uh}</span>
                <span className="text-xl text-dim">h</span>
                <span className="text-6xl font-extrabold tracking-tight">{um}</span>
                <span className="text-xl text-dim">min</span>
              </div>
              <p className="text-sm text-faint mt-2">{t('dash.unique.sub')}</p>
            </section>
            <div className="grid grid-cols-2 gap-4">
              <StatTile label={t('dash.releases')} value={nf.format(totals.releases)} sub={t('dash.notOnline', { n: totals.notOnline })} />
              <StatTile label={t('dash.total')} value={fmtH(totals.audioSeconds)} />
              <StatTile label={t('dash.tracks')} value={nf.format(totals.tracks)} />
              <StatTile label={t('dash.scans')} value={nf.format(totals.scans)} />
            </div>
          </div>

          <Card title={t('dash.pipeline')}>
            <PipelineBar pipeline={pipeline} total={totals.releases} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={useYears ? t('dash.years') : t('dash.decades')}>
              {timeline.length ? <Columns data={timeline} label={(d) => d.label} /> : <p className="text-sm text-faint">{t('dash.empty')}</p>}
            </Card>
            <Card title={t('dash.formats')}>
              <RankedBars items={formats} icon={(name) => <FormatIcon format={name} className="w-3.5 h-3.5 text-faint shrink-0" />} />
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title={t('dash.cities')}>
              <RankedBars items={stats.cities} linkType="city" />
            </Card>
            <Card title={t('dash.labels')}>
              <RankedBars items={stats.labels} linkType="label" />
            </Card>
            <Card title={t('dash.studios')}>
              <RankedBars items={stats.studios} linkType="studio" />
            </Card>
          </div>

          <Card title={t('dash.atRisk')}>
            {!stats.atRisk.length ? (
              <p className="text-sm text-faint">{t('dash.atRisk.none')}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {stats.atRisk.map((r) => (
                  <li key={r.id}>
                    <Link to={`/release/${r.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-card p-2.5 hover:border-risk/50 transition-colors">
                      <div style={{ containerType: 'inline-size' }} className="w-12 shrink-0">
                        <Cover release={r} className="w-12 h-12" rounded="rounded" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <StatusDot status="red" />
                          <span className="font-mono text-[10px] text-faint">{r.id}</span>
                        </div>
                        <div className="text-sm font-medium truncate">{r.artist}</div>
                        <div className="text-xs text-dim truncate">
                          {r.title} · {r.format}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
