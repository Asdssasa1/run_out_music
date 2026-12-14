import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { hexToRgb } from '../lib/format.js';
import { translate } from '../lib/i18n.js';

export const ACCENTS = [
  { id: 'amber', hex: '#F59E0B' },
  { id: 'emerald', hex: '#10B981' },
  { id: 'cobalt', hex: '#3B6CF6' },
  { id: 'ruby', hex: '#E11D48' },
];

const KEY = 'runout.settings';
const browserLang = () => (navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en';

function load() {
  try {
    return { theme: 'dark', accent: ACCENTS[0].hex, lang: browserLang(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { theme: 'dark', accent: ACCENTS[0].hex, lang: browserLang() };
  }
}

const Ctx = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings));
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.lang = settings.lang;
    const rgb = hexToRgb(settings.accent) || hexToRgb(ACCENTS[0].hex);
    root.style.setProperty('--accent', rgb.join(' '));
    // readable text on the accent colour (relative luminance)
    const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    root.style.setProperty('--accent-ink', lum > 0.55 ? '20 16 8' : '255 255 255');
  }, [settings]);

  const update = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);
  const t = useCallback((key, vars) => translate(settings.lang, key, vars), [settings.lang]);

  const value = useMemo(() => ({ ...settings, update, t }), [settings, update, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;
