import { useEffect, useState } from 'react';
import { Bot, Check, Download, HardDrive, Languages, Moon, Palette, ScanText, Sun, Wifi } from 'lucide-react';
import { Field, Spinner } from '../components/ui.jsx';
import { VinylSvg } from '../components/VinylLogo.jsx';
import { ACCENTS, useSettings } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import ResetDemoButton from '../components/ResetDemoButton.jsx';
import { api } from '../lib/api.js';
import { cx, hexToRgb } from '../lib/format.js';
import { LANGS } from '../lib/i18n.js';

function Section({ icon: Icon, title, sub, children }) {
  return (
    <section className="panel p-5">
      <div className="flex items-center gap-2.5">
        <Icon className="w-4 h-4 text-accent" />
        <h2 className="font-semibold">{title}</h2>
      </div>
      {sub && <p className="text-xs text-faint mt-1.5 max-w-2xl leading-relaxed">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function Settings() {
  const { t, theme, accent, lang, update } = useSettings();
  const { toast } = useUI();
  const [hex, setHex] = useState(accent);
  const [system, setSystem] = useState(null);
  const [ai, setAi] = useState(null);
  const [key, setKey] = useState('');
  const [savingAi, setSavingAi] = useState(false);

  useEffect(() => setHex(accent), [accent]);
  useEffect(() => {
    api.system().then(setSystem).catch(() => {});
    api.settings().then((s) => setAi(s.ai)).catch(() => {});
  }, []);

  const isPreset = ACCENTS.some((a) => a.hex.toLowerCase() === accent.toLowerCase());

  const saveAi = async (patch) => {
    setSavingAi(true);
    try {
      const s = await api.saveSettings({ ai: patch });
      setAi(s.ai);
      setKey('');
      toast(t('common.saved'), 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
    setSavingAi(false);
  };

  return (
    <div className="animate-fade-in max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">{t('set.title')}</h1>

      <Section icon={Palette} title={t('set.appearance')}>
        <div className="grid gap-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-5">
            <div>
              <span className="field-label">{t('set.theme')}</span>
              <div className="flex gap-2">
                {[
                  ['dark', Moon],
                  ['light', Sun],
                ].map(([v, Icon]) => (
                  <button key={v} className={cx('btn', theme === v && 'border-accent/60 bg-accent/10')} onClick={() => update({ theme: v })}>
                    <Icon className="w-4 h-4" /> {t(`set.${v}`)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="field-label">{t('set.accent')}</span>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => update({ accent: a.hex })}
                    className={cx('btn pl-2', accent.toLowerCase() === a.hex.toLowerCase() && 'border-accent/60 bg-accent/10')}
                  >
                    <span className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: a.hex }}>
                      {accent.toLowerCase() === a.hex.toLowerCase() && <Check className="w-3 h-3 text-black/70" />}
                    </span>
                    {t(`set.accent.${a.id}`)}
                  </button>
                ))}
                <label className={cx('btn pl-2 cursor-pointer', !isPreset && 'border-accent/60 bg-accent/10')}>
                  <input
                    type="color"
                    value={hexToRgb(hex) ? hex : '#f59e0b'}
                    onChange={(e) => {
                      setHex(e.target.value);
                      update({ accent: e.target.value });
                    }}
                    className="w-5 h-5 rounded-full overflow-hidden border-0 p-0 bg-transparent cursor-pointer [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full"
                  />
                  {t('set.accent.custom')}
                </label>
                <input
                  className="input w-28 font-mono"
                  value={hex}
                  onChange={(e) => {
                    setHex(e.target.value);
                    if (hexToRgb(e.target.value)) update({ accent: e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}` });
                  }}
                  placeholder="#F59E0B"
                />
              </div>
            </div>
            <div>
              <span className="field-label">{t('set.language')}</span>
              <div className="flex gap-2">
                {Object.entries(LANGS).map(([k, label]) => (
                  <button key={k} className={cx('btn', lang === k && 'border-accent/60 bg-accent/10')} onClick={() => update({ lang: k })}>
                    <Languages className="w-4 h-4" /> {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="hidden md:flex flex-col items-center justify-center gap-3 px-6 rounded-xl bg-surface border border-line">
            <VinylSvg size={120} showArm={false} />
            <div className="flex gap-2">
              <span className="btn btn-sm btn-primary pointer-events-none">Primary</span>
              <span className="tab tab-active h-8 text-xs pointer-events-none">Tab</span>
            </div>
            <div className="w-36 h-1.5 rounded-full bg-raised overflow-hidden">
              <div className="h-full w-2/3 bg-accent" />
            </div>
          </div>
        </div>
      </Section>

      <Section icon={Bot} title={t('set.ai')} sub={t('set.ai.sub')}>
        {!ai ? (
          <Spinner />
        ) : (
          <div className="grid gap-4 sm:grid-cols-[180px_1fr_200px] items-end">
            <Field label={t('set.provider')}>
              <select className="input" value={ai.provider} onChange={(e) => saveAi({ provider: e.target.value, model: '' })}>
                <option value="openai">OpenAI</option>
                <option value="gemini">Google Gemini</option>
              </select>
            </Field>
            <Field label={t('set.apiKey')} hint={ai.hasKey ? t('set.apiKey.saved', { hint: ai.keyHint }) : ''}>
              <div className="flex gap-2">
                <input className="input font-mono" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={ai.provider === 'gemini' ? 'AIza…' : 'sk-…'} />
                <button className="btn btn-primary" disabled={!key.trim() || savingAi} onClick={() => saveAi({ apiKey: key })}>
                  {t('common.save')}
                </button>
              </div>
            </Field>
            <Field label={t('set.model')}>
              <input
                className="input font-mono text-xs"
                defaultValue={ai.model}
                key={ai.provider}
                placeholder={ai.defaultModels[ai.provider]}
                onBlur={(e) => e.target.value !== ai.model && saveAi({ model: e.target.value })}
              />
            </Field>
            {ai.hasKey && (
              <div className="sm:col-span-3">
                <button className="btn btn-sm btn-danger" onClick={() => saveAi({ apiKey: '' })}>
                  {t('set.apiKey.clear')}
                </button>
              </div>
            )}
          </div>
        )}
      </Section>

      <Section icon={HardDrive} title={t('set.storage')}>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="field-label">{t('set.storagePath')}</dt>
            <dd className="font-mono text-xs break-all text-dim">{system?.storagePath || '…'}</dd>
            {system?.storageNote && <dd className="text-xs text-risk mt-1">{system.storageNote}</dd>}
          </div>
          {system?.lanUrls?.length > 0 && (
            <div>
              <dt className="field-label flex items-center gap-1.5">
                <Wifi className="w-3 h-3" /> {t('set.lan')}
              </dt>
              <dd className="flex flex-wrap gap-2">
                {system.lanUrls.map((u) => (
                  <a key={u} href={u} className="code hover:text-accent">
                    {u}
                  </a>
                ))}
              </dd>
            </div>
          )}
        </dl>
        <p className="text-xs text-faint mt-3 max-w-2xl leading-relaxed">{t('demo.storageNote')}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <button className="btn" onClick={() => api.downloadBackup().catch((e) => toast(e.message, 'error'))}>
            <Download className="w-4 h-4" /> {t('set.backup')}
          </button>
          <ResetDemoButton />
        </div>
      </Section>

      <Section icon={ScanText} title={t('set.ocr')} sub={t('set.ocr.sub')}>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="code">tesseract.js 5.1.1 · LSTM · cdn.jsdelivr.net</span>
          <span className="code">eng</span>
          <span className="code">deu</span>
        </div>
      </Section>

      <p className="text-[11px] text-faint pb-4">
        RunOut Music {system?.version} · {t('brand.tagline')}
      </p>
    </div>
  );
}
