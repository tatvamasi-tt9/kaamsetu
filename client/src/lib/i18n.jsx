import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import hi from './hi';

// English text is the key. Missing Hindi strings fall back to English, so nothing ever renders blank.
const I18nContext = createContext(null);
const STORAGE_KEY = 'kaamsetu.lang';

function initialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'hi' || saved === 'en') return saved;
  } catch { /* storage unavailable */ }
  return (navigator.language || '').toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  }, []);

  const t = useCallback((text, vars) => {
    let out = lang === 'hi' ? (hi[text] ?? text) : text;
    if (vars) Object.entries(vars).forEach(([k, v]) => { out = out.replaceAll(`{${k}}`, String(v)); });
    return out;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
