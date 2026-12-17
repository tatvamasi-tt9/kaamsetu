import { useMemo, useState } from 'react';
import { Avatar, Button, Field, Icon, Notice, cx, inputClass } from './ui';
import MapView from './map/MapView';
import { CATEGORIES } from '../lib/constants';
import { geoErrorKey, getPosition } from '../lib/geo';
import { useI18n } from '../lib/i18n';

// Shared by first-time onboarding and the profile editor.
export default function WorkerProfileForm({ initial = {}, hasLocation = false, submitLabel, onSubmit }) {
  const { t } = useI18n();
  const [name, setName] = useState(initial.name || '');
  const [photo, setPhoto] = useState('');
  const existingPhoto = initial.profilePhoto || '';
  const [cats, setCats] = useState(initial.categories || []);
  const [years, setYears] = useState(initial.experience != null ? String(initial.experience) : '');
  const [price, setPrice] = useState(initial.startingPrice ? String(initial.startingPrice) : '');
  const [bio, setBio] = useState(initial.bio || '');
  const [loc, setLoc] = useState(null);
  const [locMsg, setLocMsg] = useState('');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function toggle(id) {
    setCats((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 4 ? c : [...c, id]));
  }

  function onPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      setError(t('Choose a PNG, JPEG or WebP photo under 1 MB.')); e.target.value = ''; return;
    }
    const reader = new FileReader();
    reader.onload = () => { setPhoto(String(reader.result)); setError(''); };
    reader.readAsDataURL(file);
  }

  async function detect() {
    setLocating(true); setLocMsg('');
    try {
      const p = await getPosition();
      setLoc({ latitude: p.latitude, longitude: p.longitude });
      setLocMsg(t('Location saved. You will get jobs near here.'));
    } catch (e) { setLocMsg(t(geoErrorKey(e))); } finally { setLocating(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError(t('Enter your name.'));
    if (cats.length === 0) return setError(t('Choose at least one trade.'));
    if (years === '' || !Number.isInteger(Number(years)) || Number(years) < 0 || Number(years) > 60) return setError(t('Enter your years of experience (0 to 60).'));
    if (!hasLocation && !loc) return setError(t('Share your current location so we can match you with nearby jobs.'));
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(), categories: cats, experienceYears: Number(years), bio: bio.trim(),
        ...(price !== '' ? { startingPrice: Number(price) } : {}),
        ...(loc ? { latitude: loc.latitude, longitude: loc.longitude } : {}),
        ...(photo ? { profilePhoto: photo } : {}),
      });
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }

  const mapMarkers = useMemo(() => (loc ? [{ id: 'me', type: 'me', lat: loc.latitude, lng: loc.longitude }] : []), [loc]);

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="flex items-center gap-4">
        <Avatar name={name || '?'} src={photo || existingPhoto} size={72} />
        <label className="cursor-pointer rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-semibold hover:bg-sand focus-within:ring-4 focus-within:ring-brand-500/15">
          <Icon name="camera" size={16} className="mr-1.5 inline" />{photo || existingPhoto ? t('Change photo') : t('Add a photo')}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onPhoto} className="sr-only" />
        </label>
      </div>

      <Field label={t('Your name')} htmlFor="w-name">
        <input id="w-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className={inputClass} placeholder={t('Name customers will see')} />
      </Field>

      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('Your trades')} <span className="font-normal text-muted">({t('up to 4')})</span></p>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const on = cats.includes(c.id);
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)}
                className={cx('inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-ink-2 hover:bg-sand')}>
                <Icon name={on ? 'check' : c.icon} size={16} />{t(c.id)}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted">{t('The first trade you pick is your main one.')}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Years of experience')} htmlFor="w-years">
          <input id="w-years" type="number" min="0" max="60" inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value)} className={inputClass} placeholder="5" />
        </Field>
        <Field label={t('Minimum charge (₹)')} htmlFor="w-price" hint={t('Shown to customers')}>
          <input id="w-price" type="number" min="0" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} placeholder="300" />
        </Field>
      </div>

      <Field label={t('About you')} htmlFor="w-bio" hint={`${bio.length}/400`}>
        <textarea id="w-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={400} rows={3} placeholder={t('Tell customers about your skills and experience')}
          className="w-full resize-none rounded-xl border border-line bg-white p-3.5 text-[15px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15" />
      </Field>

      <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="flex items-center gap-2 text-sm font-bold"><Icon name="pin" size={18} className="text-brand-600" />{t('Your work area')}</p>
        <p className="mt-1 text-xs text-muted">{t('We use your location to match you with jobs within 10 km. It updates automatically while you are online.')}</p>
        {loc && <div className="mt-3 overflow-hidden rounded-xl border border-line"><MapView className="h-36" center={[loc.latitude, loc.longitude]} zoom={15} markers={mapMarkers} fit={[[loc.latitude, loc.longitude]]} /></div>}
        <Button variant="secondary" className="mt-3 w-full" loading={locating} onClick={detect} icon="locate">
          {loc || hasLocation ? t('Update my location') : t('Use my current location')}
        </Button>
        {locMsg && <p className={cx('mt-2 text-xs font-medium', loc ? 'text-ok' : 'text-danger')} role="status">{locMsg}</p>}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="accent" size="lg" className="w-full" loading={saving}>{submitLabel}</Button>
    </form>
  );
}
