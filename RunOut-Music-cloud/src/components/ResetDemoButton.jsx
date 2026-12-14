import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { Spinner } from './ui.jsx';

/**
 * "Reset demo": one click (plus a confirm) restores the 10 demo releases in this browser.
 * The page is reloaded afterwards so the player, open dialogs and caches start clean.
 */
export default function ResetDemoButton({ compact = false }) {
  const t = useT();
  const { confirm, toast } = useUI();
  const [busy, setBusy] = useState(false);

  const reset = async () => {
    if (!(await confirm(t('demo.resetConfirm'), { danger: true, okLabel: t('demo.resetOk') }))) return;
    setBusy(true);
    try {
      await api.resetDemo();
      sessionStorage.setItem('runout.demo.justReset', '1');
      window.location.assign('/#/');
      window.location.reload();
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <button
        className="btn btn-sm h-8 border-dashed text-[11px] uppercase tracking-wider"
        onClick={reset}
        disabled={busy}
        title={t('demo.resetTitle')}
      >
        {busy ? <Spinner className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
        <span className="hidden md:inline">{t('demo.reset')}</span>
      </button>
    );
  }
  return (
    <button className="btn btn-danger" onClick={reset} disabled={busy} title={t('demo.resetTitle')}>
      {busy ? <Spinner className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />} {t('demo.reset')}
    </button>
  );
}
