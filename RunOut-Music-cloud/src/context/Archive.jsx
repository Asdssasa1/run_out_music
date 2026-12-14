import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useT } from './Settings.jsx';
import { useUI } from './UI.jsx';

// Shared catalogue summaries (catalogue, scene graph, vinyl status pop-up).
const Ctx = createContext(null);

export function ArchiveProvider({ children }) {
  const [releases, setReleases] = useState(null);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      setReleases(await api.releases());
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Confirmation after "Reset demo" (the page reloads, so the message is passed along).
  const { toast } = useUI();
  const t = useT();
  useEffect(() => {
    if (sessionStorage.getItem('runout.demo.justReset')) {
      sessionStorage.removeItem('runout.demo.justReset');
      toast(t('demo.resetDone'), 'success');
    }
  }, [toast, t]);

  const value = useMemo(() => ({ releases, error, refresh }), [releases, error, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useArchive = () => useContext(Ctx);
