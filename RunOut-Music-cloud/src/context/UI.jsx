import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useT } from './Settings.jsx';

// Toast notifications + promise-based confirm dialog.
const Ctx = createContext(null);

export function UIProvider({ children }) {
  const t = useT();
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const resolver = useRef(null);

  const toast = useCallback((message, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((l) => [...l, { id, message, kind }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);

  const confirm = useCallback(
    (message, { danger = false, okLabel } = {}) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setDialog({ message, danger, okLabel });
      }),
    [],
  );

  const close = (v) => {
    resolver.current?.(v);
    resolver.current = null;
    setDialog(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="fixed z-[80] bottom-24 right-4 flex flex-col gap-2 pointer-events-none">
        {toasts.map((x) => (
          <div
            key={x.id}
            className="pointer-events-auto animate-fade-in flex items-start gap-2.5 max-w-sm card px-3.5 py-2.5 shadow-2xl text-sm"
          >
            {x.kind === 'error' ? (
              <CircleAlert className="w-4 h-4 mt-0.5 text-risk shrink-0" />
            ) : x.kind === 'success' ? (
              <CircleCheck className="w-4 h-4 mt-0.5 text-safe shrink-0" />
            ) : (
              <Info className="w-4 h-4 mt-0.5 text-accent shrink-0" />
            )}
            <span className="leading-snug">{x.message}</span>
          </div>
        ))}
      </div>
      {dialog && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onMouseDown={() => close(false)}>
          <div className="card w-full max-w-md p-5 animate-pop-in shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex gap-3">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${dialog.danger ? 'bg-risk/15 text-risk' : 'bg-accent/15 text-accent'}`}>
                <CircleAlert className="w-5 h-5" />
              </div>
              <p className="text-sm leading-relaxed pt-1.5">{dialog.message}</p>
              <button className="icon-btn -mt-1 -mr-1 shrink-0" onClick={() => close(false)} aria-label={t('common.close')}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button className="btn" onClick={() => close(false)} autoFocus>
                {t('common.cancel')}
              </button>
              <button className={dialog.danger ? 'btn bg-risk text-white border-transparent hover:bg-risk/90' : 'btn btn-primary'} onClick={() => close(true)}>
                {dialog.okLabel || (dialog.danger ? t('common.delete') : t('common.yes'))}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useUI = () => useContext(Ctx);
