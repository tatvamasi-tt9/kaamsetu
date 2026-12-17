import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from '../components/ui/Icon';

const ToastContext = createContext(null);
const TONES = { info: 'bg-ink text-white', ok: 'bg-ok text-white', error: 'bg-danger text-white', warn: 'bg-saffron-500 text-ink' };
const ICONS = { info: 'info', ok: 'check', error: 'alert', warn: 'alert' };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const push = useCallback((message, tone = 'info', ms = 4200) => {
    idRef.current += 1;
    const id = idRef.current;
    setToasts((all) => [...all.slice(-2), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), ms);
  }, [dismiss]);

  const api = useMemo(() => ({
    info: (m) => push(m, 'info'), ok: (m) => push(m, 'ok'), error: (m) => push(m, 'error', 6000), warn: (m) => push(m, 'warn', 5000),
  }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[3000] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" style={{ animation: 'ks-toast .25s ease' }}
            className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ${TONES[t.tone]}`}>
            <Icon name={ICONS[t.tone]} size={18} className="shrink-0" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
