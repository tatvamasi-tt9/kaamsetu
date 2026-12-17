import { useEffect, useRef, useState } from 'react';
import { Icon } from '../ui';
import { searchPlaces } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';

// Rapido-style place/address autocomplete backed by OpenStreetMap Nominatim.
export default function AddressSearch({ value, onChange, onSelect, placeholder, id, className = '' }) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState(value ?? '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrap = useRef(null);
  const skipNext = useRef(false);

  useEffect(() => {
    if (value !== undefined && value !== query) {
      skipNext.current = true;
      setQuery(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const onDocClick = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (skipNext.current) { skipNext.current = false; return undefined; }
    const q = query.trim();
    if (q.length < 3) { setResults([]); setLoading(false); return undefined; }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      const list = await searchPlaces(q, lang, ctrl.signal);
      if (!ctrl.signal.aborted) {
        setResults(list);
        setOpen(list.length > 0);
        setLoading(false);
      }
    }, 350);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [query, lang]);

  function handleInput(e) {
    const next = e.target.value;
    setQuery(next);
    onChange?.(next);
  }

  function pick(item) {
    skipNext.current = true;
    setQuery(item.short);
    setOpen(false);
    setResults([]);
    onSelect?.(item);
  }

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
          <Icon name="pin" size={16} />
        </span>
        <input
          id={id}
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => { if (results.length > 0) setOpen(true); }}
          placeholder={placeholder || t('Search area, street, city or PIN…')}
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-line bg-white pl-9 pr-9 text-sm font-medium outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
        />
        {query && (
          <button
            type="button"
            aria-label={t('Clear')}
            onClick={() => { setQuery(''); setResults([]); setOpen(false); onChange?.(''); }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-sand hover:text-ink"
          >
            <Icon name="close" size={14} />
          </button>
        )}
      </div>

      {loading && (
        <p className="mt-1 text-xs text-muted">{t('Searching places…')}</p>
      )}

      {open && results.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-[900] mt-1 max-h-56 overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-card"
        >
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => pick(item)}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-brand-50"
              >
                <Icon name="pin" size={16} className="mt-0.5 shrink-0 text-brand-600" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{item.short}</p>
                  <p className="truncate text-xs text-muted">{item.label}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
