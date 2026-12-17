import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AddressSearch from '../../components/map/AddressSearch';
import MapView from '../../components/map/MapView';
import MapScreen from '../../components/map/MapScreen';
import { Badge, Button, Icon, IconButton, Notice, cx } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { CATEGORIES, DEFAULT_CENTER, categoryById } from '../../lib/constants';
import { geoErrorKey, getPosition, reverseGeocode } from '../../lib/geo';
import { rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const SpeechRecognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

export default function Book() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const hasSaved = user?.address?.latitude != null && user?.address?.longitude != null;
  const savedCenter = useMemo(
    () => (hasSaved ? [user.address.latitude, user.address.longitude] : DEFAULT_CENTER),
    [hasSaved, user?.address?.latitude, user?.address?.longitude],
  );
  const savedAddressText = [user?.address?.line, user?.address?.city, user?.address?.pincode].filter(Boolean).join(', ');

  const [locMode, setLocMode] = useState(hasSaved ? 'saved' : 'current');
  const [category, setCategory] = useState('Plumber');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState(categoryById('Plumber').hint);
  const budgetTouched = useRef(false);
  const [pos, setPos] = useState({ lat: savedCenter[0], lng: savedCenter[1] });
  const [focus, setFocus] = useState(null);
  const [address, setAddress] = useState(hasSaved ? savedAddressText : '');
  const [customAddressTouched, setCustomAddressTouched] = useState(false);
  const skipGeocode = useRef(hasSaved);
  const [addressLoading, setAddressLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [locating, setLocating] = useState(false);
  const [nearby, setNearby] = useState({ count: null, nearestEtaMinutes: null, workers: [] });
  const [activeJob, setActiveJob] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const recognizer = useRef(null);
  const cat = categoryById(category);

  // Resume an in-flight trip, if any.
  useEffect(() => {
    api.get('/jobs/active').then(({ job }) => {
      if (!job) return;
      if (['searching', 'on_the_way', 'arrived', 'in_progress'].includes(job.status)) navigate(`/home/trip/${job._id}`, { replace: true });
      else setActiveJob(job);
    }).catch(() => {});
  }, [navigate]);

  const locateMe = useCallback(async (silent = false) => {
    setLocating(true);
    try {
      const p = await getPosition();
      skipGeocode.current = false;
      setCustomAddressTouched(false);
      setLocMode('current');
      setPos({ lat: p.latitude, lng: p.longitude });
      setFocus({ lat: p.latitude, lng: p.longitude, zoom: 16, key: Date.now() });
      setGeoNotice('');
    } catch (e) {
      if (!silent) toast.error(t(geoErrorKey(e)));
      setGeoNotice(t(geoErrorKey(e)));
    } finally {
      setLocating(false);
    }
  }, [t, toast]);

  useEffect(() => {
    if (!hasSaved) locateMe(true);
  }, [hasSaved, locateMe]);

  function useSavedAddress() {
    if (!hasSaved) return;
    skipGeocode.current = true;
    setCustomAddressTouched(false);
    setLocMode('saved');
    setGeoNotice('');
    setAddress(savedAddressText);
    setPos({ lat: savedCenter[0], lng: savedCenter[1] });
    setFocus({ lat: savedCenter[0], lng: savedCenter[1], zoom: 16, key: Date.now() });
  }

  function useOtherAddress() {
    skipGeocode.current = false;
    setCustomAddressTouched(false);
    setLocMode('other');
    setGeoNotice('');
  }

  // Address for the pin, debounced so we don't hit the geocoder on every drag frame.
  useEffect(() => {
    if (skipGeocode.current || customAddressTouched) return undefined;
    setAddressLoading(true);
    const id = setTimeout(async () => {
      const resolved = await reverseGeocode(pos.lat, pos.lng, lang);
      if (resolved) setAddress(resolved);
      setAddressLoading(false);
    }, 500);
    return () => clearTimeout(id);
  }, [pos.lat, pos.lng, lang, customAddressTouched]);

  // Nearby availability for the chosen trade.
  useEffect(() => {
    let alive = true;
    const load = () => api.get(`/jobs/nearby?lat=${pos.lat}&lng=${pos.lng}&category=${category}`)
      .then((d) => { if (alive) setNearby(d); }).catch(() => {});
    const id = setTimeout(load, 400);
    const poll = setInterval(load, 15000);
    return () => { alive = false; clearTimeout(id); clearInterval(poll); };
  }, [pos.lat, pos.lng, category]);

  function pickCategory(id) {
    setCategory(id);
    if (!budgetTouched.current) setBudget(categoryById(id).hint);
  }

  function toggleVoice() {
    if (!SpeechRecognition) return;
    if (listening) { recognizer.current?.stop(); return; }
    const r = new SpeechRecognition();
    r.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = false;
    r.onresult = (e) => setDescription((d) => `${d ? `${d} ` : ''}${e.results[0][0].transcript}`.slice(0, 600));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recognizer.current = r;
    setListening(true);
    r.start();
  }

  async function submit() {
    setError('');
    if (description.trim().length < 5) { setError(t('Describe the work in a few words.')); return; }
    setSubmitting(true);
    try {
      const { job } = await api.post('/jobs', { category, description: description.trim(), budget, latitude: pos.lat, longitude: pos.lng, address });
      navigate(`/home/trip/${job._id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.data?.jobId) { navigate(`/home/trip/${e.data.jobId}`); return; }
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  const markers = useMemo(() => nearby.workers.map((w, i) => ({ id: `n${i}`, type: 'near', lat: w.lat, lng: w.lng })), [nearby.workers]);
  const step = budget >= 2000 ? 100 : 50;

  return (
    <MapScreen
      renderMap={(pad) => (
        <MapView
          className="h-full" center={savedCenter} zoom={hasSaved ? 16 : 14} markers={markers} focus={focus} bottomPadding={pad} centerPin pinLifted={dragging}
          onMoveStart={() => setDragging(true)}
          onMoveEnd={({ lat, lng, fromUser }) => {
            setDragging(false);
            if (fromUser) {
              skipGeocode.current = false;
              setLocMode('other');
            }
            setPos({ lat, lng });
          }}
        />
      )}
      overlay={(
        <div className="pointer-events-auto flex justify-end">
          <IconButton icon="locate" label={t('Use my current location')} onClick={() => locateMe(false)} disabled={locating} className={locating ? 'animate-pulse' : ''} size={44} />
        </div>
      )}
    >
      <div className="space-y-5 p-4 pb-5 md:p-6">
        <div>
          <h1 className="text-xl font-extrabold md:text-2xl">{t('What work do you need?')}</h1>
          <p className="mt-0.5 text-sm text-muted">{t('Pick a trade, describe the job, and a nearby mistri will be on the way.')}</p>
        </div>

        {activeJob && (
          <Link to={`/home/trip/${activeJob._id}`} className="flex items-center justify-between rounded-2xl bg-saffron-100 px-4 py-3 text-sm font-semibold text-[#7a4f00]">
            <span>{activeJob.status === 'completed' ? t('Your last job needs a quick wrap-up') : t('You have a request waiting')}</span>
            <Icon name="chevR" size={18} />
          </Link>
        )}

        <section aria-label={t('Job location')} className="space-y-3 rounded-2xl border border-line bg-paper p-3.5">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('Location source')}>
            {hasSaved && (
              <button type="button" role="radio" aria-checked={locMode === 'saved'} onClick={useSavedAddress}
                className={cx('rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
                  locMode === 'saved' ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-ink-2 hover:bg-sand')}>
                {t('Saved address')}
              </button>
            )}
            <button type="button" role="radio" aria-checked={locMode === 'current'} onClick={() => locateMe(false)} disabled={locating}
              className={cx('rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
                locMode === 'current' ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-ink-2 hover:bg-sand')}>
              {locating ? t('Detecting…') : t('Current location')}
            </button>
            <button type="button" role="radio" aria-checked={locMode === 'other'} onClick={useOtherAddress}
              className={cx('rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
                locMode === 'other' ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-ink-2 hover:bg-sand')}>
              {t('Other address')}
            </button>
          </div>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Icon name="pin" size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('Job location')}</p>
              {locMode === 'other' ? (
                <AddressSearch
                  className="mt-1.5"
                  value={address}
                  onChange={(val) => { setCustomAddressTouched(true); setAddress(val); }}
                  onSelect={(item) => {
                    skipGeocode.current = true;
                    setCustomAddressTouched(true);
                    setAddress(item.short);
                    setPos({ lat: item.lat, lng: item.lng });
                    setFocus({ lat: item.lat, lng: item.lng, zoom: 16, key: Date.now() });
                  }}
                  placeholder={t('Search area, street, city or PIN…')}
                />
              ) : (
                <p className="mt-0.5 line-clamp-2 min-h-[1.25rem] text-[15px] font-semibold leading-snug">
                  {dragging || addressLoading ? <span className="text-muted">{t('Finding address…')}</span> : address || t('Move the map to set the exact spot')}
                </p>
              )}
              <p className="mt-1 text-xs text-muted">{t('Drag the map so the pin sits on the exact spot.')}</p>
            </div>
          </div>
        </section>
        {geoNotice && <Notice tone="warn">{geoNotice}</Notice>}

        <section aria-label={t('Trade')}>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:-mx-6 md:px-6" role="radiogroup" aria-label={t('Trade')}>
            {CATEGORIES.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={category === c.id} onClick={() => pickCategory(c.id)}
                className={cx('flex w-[84px] shrink-0 flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-bold transition-all',
                  category === c.id ? 'border-brand-600 bg-brand-50 text-brand-700 ring-2 ring-brand-600/20' : 'border-line bg-white text-ink-2 hover:bg-sand')}>
                <span className={cx('grid h-10 w-10 place-items-center rounded-xl', category === c.id ? 'bg-brand-600 text-white' : 'bg-sand text-ink-2')}><Icon name={c.icon} size={20} /></span>
                {t(c.id)}
              </button>
            ))}
          </div>
        </section>

        <section>
          <label htmlFor="job-desc" className="mb-1.5 block text-sm font-bold">{t('Tell us about the work')}</label>
          <div className="relative">
            <textarea id="job-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={600}
              placeholder={t('Example: {example}', { example: t(cat.examples[0]) })}
              className="w-full resize-none rounded-xl border border-line bg-white p-3.5 pr-14 text-[15px] outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15" />
            {SpeechRecognition && (
              <button type="button" onClick={toggleVoice} aria-label={listening ? t('Stop listening') : t('Speak instead')} aria-pressed={listening}
                className={cx('absolute right-2.5 top-2.5 grid h-10 w-10 place-items-center rounded-full transition-colors', listening ? 'animate-pulse bg-danger text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100')}>
                <Icon name="mic" size={18} />
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {cat.examples.slice(0, 3).map((ex) => (
              <button key={ex} type="button" onClick={() => setDescription(t(ex))}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink-2 hover:bg-sand">{t(ex)}</button>
            ))}
          </div>
        </section>

        <section aria-label={t('Your offer')}>
          <div className="flex items-end justify-between">
            <label htmlFor="budget" className="text-sm font-bold">{t('Your offer')}</label>
            <span className="text-xs text-muted">{t('Usually {range}', { range: `${rupees(cat.min)}–${rupees(cat.hint * 2)}` })}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-line bg-white p-2">
            <IconButton icon="minus" label={t('Decrease')} size={44} onClick={() => { budgetTouched.current = true; setBudget((b) => Math.max(100, b - step)); }} />
            <div className="flex flex-1 items-center justify-center text-3xl font-extrabold tabular">
              <span className="mr-0.5 text-xl text-muted">₹</span>
              <input id="budget" inputMode="numeric" value={budget} aria-label={t('Your offer')}
                onChange={(e) => { budgetTouched.current = true; setBudget(Math.min(100000, Number(e.target.value.replace(/\D/g, '')) || 0)); }}
                className="w-28 bg-transparent text-center outline-none" />
            </div>
            <IconButton icon="plus" label={t('Increase')} size={44} onClick={() => { budgetTouched.current = true; setBudget((b) => Math.min(100000, b + step)); }} />
          </div>
          <p className="mt-1.5 text-xs text-muted">{t('A higher offer gets accepted faster. You pay the worker in cash after the job.')}</p>
        </section>

        <section aria-live="polite" className="flex items-center gap-2.5 rounded-xl bg-brand-50 px-3.5 py-2.5 text-sm font-semibold text-brand-700">
          <span className="relative flex h-2.5 w-2.5">
            {nearby.count > 0 && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-60" />}
            <span className={cx('relative inline-flex h-2.5 w-2.5 rounded-full', nearby.count > 0 ? 'bg-brand-500' : 'bg-muted')} />
          </span>
          {nearby.count == null ? t('Checking who is nearby…')
            : nearby.count > 0 ? t('{n} {trade} online nearby · about {m} min away', { n: nearby.count, trade: t(category), m: nearby.nearestEtaMinutes })
              : t('No {trade} online right now — we will keep searching', { trade: t(category) })}
        </section>

        {error && <Notice tone="error">{error}</Notice>}
        <Button variant="accent" size="lg" className="w-full" loading={submitting} onClick={submit} iconRight="arrowR">
          {t('Request a {trade} · {price}', { trade: t(category), price: rupees(budget) })}
        </Button>
        <p className="text-center text-xs text-muted"><Badge tone="neutral"><Icon name="shield" size={12} />{t('Work starts only after you share a 4-digit PIN')}</Badge></p>
      </div>
    </MapScreen>
  );
}
