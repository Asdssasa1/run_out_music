import { Link, NavLink, Outlet } from 'react-router-dom';
import { Gauge, Library, Moon, Plus, Settings2, Sun, Waypoints } from 'lucide-react';
import { useSettings } from '../context/Settings.jsx';
import { cx } from '../lib/format.js';
import PlayerBar from './PlayerBar.jsx';
import ResetDemoButton from './ResetDemoButton.jsx';
import VinylLogo from './VinylLogo.jsx';

const NAV = [
  { to: '/', key: 'nav.catalog', icon: Library, end: true },
  { to: '/scene', key: 'nav.scene', icon: Waypoints },
  { to: '/dashboard', key: 'nav.dashboard', icon: Gauge },
  { to: '/settings', key: 'nav.settings', icon: Settings2 },
];

export default function Layout() {
  const { t, theme, lang, update } = useSettings();
  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-base/85 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-4 h-16 flex items-center gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <VinylLogo />
            <Link to="/" className="leading-none">
              <div className="font-extrabold tracking-tight text-[17px]">
                RunOut<span className="text-accent"> Music</span>
                <span className="ml-2 align-middle text-[9px] font-bold uppercase tracking-[0.18em] px-1.5 py-0.5 rounded border border-accent/50 text-accent">
                  {t('demo.badge')}
                </span>
              </div>
              <div className="hidden xl:block text-[10px] uppercase tracking-[0.18em] text-faint mt-1">{t('brand.tagline')}</div>
            </Link>
          </div>

          <nav className="flex items-center gap-1 ml-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV.map(({ to, key, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx(
                    'flex items-center gap-2 h-9 px-3 rounded-lg text-sm transition-colors whitespace-nowrap',
                    isActive ? 'bg-accent/12 text-accent' : 'text-dim hover:text-ink hover:bg-raised',
                  )
                }
              >
                <Icon className="w-4 h-4" />
                <span className="hidden lg:inline">{t(key)}</span>
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <ResetDemoButton compact />
            <div className="hidden sm:flex items-center h-8 p-0.5 rounded-lg border border-line bg-surface text-[11px] font-semibold">
              {['en', 'de'].map((l) => (
                <button
                  key={l}
                  onClick={() => update({ lang: l })}
                  className={cx('h-full px-2 rounded-md uppercase transition-colors', lang === l ? 'bg-accent text-accent-ink' : 'text-faint hover:text-ink')}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              className="icon-btn"
              onClick={() => update({ theme: theme === 'dark' ? 'light' : 'dark' })}
              title={theme === 'dark' ? t('set.light') : t('set.dark')}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link to="/new" className="btn btn-primary">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{t('nav.new')}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 pt-6 pb-28">
        <Outlet />
      </main>

      <PlayerBar />
    </div>
  );
}
