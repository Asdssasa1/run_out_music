import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Building2, Factory, MapPin, Search, Tag, User, Users, Waypoints } from 'lucide-react';
import { Cover, Empty, EntityChip, Spinner, StatusDot } from '../components/ui.jsx';
import { useArchive } from '../context/Archive.jsx';
import { useT } from '../context/Settings.jsx';
import { cx } from '../lib/format.js';

const TYPES = ['person', 'studio', 'label', 'city', 'artist', 'plant'];
const ICONS = { artist: Users, person: User, studio: Building2, label: Tag, city: MapPin, plant: Factory };
const key = (type, name) => `${type}:${String(name).trim().toLowerCase()}`;

/** Builds the scene graph: every person / studio / label / city → releases + roles. */
function useGraph(releases) {
  return useMemo(() => {
    const nodes = new Map();
    for (const r of releases || []) {
      for (const e of r.entities) {
        const k = key(e.type, e.name);
        if (!nodes.has(k)) nodes.set(k, { key: k, type: e.type, name: e.name, releases: new Map() });
        const n = nodes.get(k);
        if (!n.releases.has(r.id)) n.releases.set(r.id, { release: r, roles: new Set() });
        n.releases.get(r.id).roles.add(e.role);
      }
    }
    return nodes;
  }, [releases]);
}

export default function Scene() {
  const t = useT();
  const { releases } = useArchive();
  const [params] = useSearchParams();
  const graph = useGraph(releases);
  const type = params.get('type');
  const name = params.get('name');

  if (!releases) {
    return (
      <div className="flex justify-center py-24 text-faint">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }
  if (type && name) return <EntityView node={graph.get(key(type, name))} type={type} name={name} graph={graph} />;
  return <SceneIndex graph={graph} t={t} />;
}

function SceneIndex({ graph, t }) {
  const [filter, setFilter] = useState('');
  const groups = TYPES.map((type) => ({
    type,
    nodes: [...graph.values()]
      .filter((n) => n.type === type && n.name.toLowerCase().includes(filter.toLowerCase()))
      .sort((a, b) => b.releases.size - a.releases.size || a.name.localeCompare(b.name)),
  })).filter((g) => g.nodes.length);

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-end gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('scene.title')}</h1>
          <p className="text-sm text-dim mt-1 max-w-2xl">{t('scene.subtitle')}</p>
        </div>
        <div className="relative ml-auto w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input className="input pl-9" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('scene.filter')} />
        </div>
      </div>
      {!groups.length ? (
        <Empty icon={Waypoints}>{t('scene.empty')}</Empty>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => {
            const Icon = ICONS[g.type];
            return (
              <section key={g.type} className="panel p-4">
                <h2 className="flex items-center gap-2 section-title mb-3">
                  <Icon className="w-4 h-4 text-accent" />
                  {t(`scene.type.${g.type}`)}
                  <span className="ml-auto font-mono normal-case tracking-normal">{g.nodes.length}</span>
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {g.nodes.map((n) => (
                    <Link
                      key={n.key}
                      to={`/scene?type=${encodeURIComponent(n.type)}&name=${encodeURIComponent(n.name)}`}
                      className={cx('chip', n.releases.size > 1 && 'border-accent/40 text-ink')}
                    >
                      {n.name}
                      <span className={cx('font-mono text-[10px]', n.releases.size > 1 ? 'text-accent' : 'text-faint')}>{n.releases.size}</span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EntityView({ node, type, name, graph }) {
  const t = useT();
  const Icon = ICONS[type] || Tag;

  // everything that appears on the same releases = local-scene neighbours
  const neighbours = useMemo(() => {
    if (!node) return [];
    const ids = new Set(node.releases.keys());
    const out = [];
    for (const n of graph.values()) {
      if (n.key === node.key) continue;
      const shared = [...n.releases.keys()].filter((id) => ids.has(id)).length;
      if (shared) out.push({ ...n, shared });
    }
    return out.sort((a, b) => b.shared - a.shared || a.name.localeCompare(b.name));
  }, [node, graph]);

  return (
    <div className="animate-fade-in">
      <Link to="/scene" className="inline-flex items-center gap-1.5 text-xs text-faint hover:text-ink mb-4">
        <ArrowLeft className="w-3.5 h-3.5" /> {t('nav.scene')}
      </Link>
      <div className="flex items-center gap-4 mb-6">
        <div className="w-14 h-14 rounded-2xl bg-accent/12 text-accent flex items-center justify-center">
          <Icon className="w-7 h-7" />
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-[0.16em] text-faint">{t(`scene.type.${type}`)}</div>
          <h1 className="text-3xl font-extrabold tracking-tight">{node?.name || name}</h1>
          <div className="text-sm text-dim mt-0.5">{t(node?.releases.size === 1 ? 'common.release' : 'common.releases', { n: node?.releases.size || 0 })}</div>
        </div>
      </div>

      {!node ? (
        <Empty icon={Waypoints}>{t('cat.empty')}</Empty>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px] items-start">
          <section>
            <h2 className="section-title mb-3">{t('scene.releases')}</h2>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {[...node.releases.values()].map(({ release: r, roles }) => (
                <Link key={r.id} to={`/release/${r.id}`} className="card p-3 flex gap-3 hover:border-accent/50 transition-colors group">
                  <div style={{ containerType: 'inline-size' }} className="w-20 shrink-0">
                    <Cover release={r} className="w-20 h-20" rounded="rounded-md" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <StatusDot status={r.status} />
                      <span className="font-mono text-[10px] text-faint">{r.id}</span>
                    </div>
                    <div className="font-semibold text-sm truncate mt-1 group-hover:text-accent">{r.artist}</div>
                    <div className="text-sm text-dim truncate">{r.title}</div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {[...roles].map((role) => (
                        <span key={role} className="text-[10px] px-1.5 h-5 inline-flex items-center rounded bg-accent/10 text-ink">
                          {t(`role.${role}`) === `role.${role}` ? role : t(`role.${role}`)}
                        </span>
                      ))}
                      <span className="text-[10px] text-faint self-center">{[r.year, r.city].filter(Boolean).join(' · ')}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
          <aside className="panel p-4">
            <h2 className="section-title mb-3">{t('scene.connected')}</h2>
            {!neighbours.length ? (
              <p className="text-sm text-faint">—</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {neighbours.map((n) => (
                  <EntityChip key={n.key} type={n.type} name={n.name} role={n.shared > 1 ? `×${n.shared}` : ''} />
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
