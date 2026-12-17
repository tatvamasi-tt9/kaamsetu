import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../../components/AppShell';
import AddressSearch from '../../components/map/AddressSearch';
import MapView from '../../components/map/MapView';
import { Button, Field, Logo, Notice, inputClass } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { DEFAULT_CENTER } from '../../lib/constants';
import { geoErrorKey, getPosition, reverseGeocode } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';

export default function CustomerOnboarding() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();

  const initialLoc = user?.address?.latitude != null && user?.address?.longitude != null
    ? { latitude: user.address.latitude, longitude: user.address.longitude }
    : { latitude: DEFAULT_CENTER[0], longitude: DEFAULT_CENTER[1] };

  const [name, setName] = useState(user?.name || '');
  const [line, setLine] = useState(user?.address?.line || '');
  const [pincode, setPincode] = useState(user?.address?.pincode || '');
  const [city, setCity] = useState(user?.address?.city || '');
  const [loc, setLoc] = useState(initialLoc);
  const [focus, setFocus] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locMsg, setLocMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function detectLocation() {
    setLocating(true);
    setLocMsg('');
    try {
      const p = await getPosition();
      setLoc({ latitude: p.latitude, longitude: p.longitude });
      setFocus({ lat: p.latitude, lng: p.longitude, zoom: 16, key: Date.now() });
      const detected = await reverseGeocode(p.latitude, p.longitude, lang);
      if (detected) {
        if (!line.trim()) setLine(detected);
        const parts = detected.split(',').map((s) => s.trim()).filter(Boolean);
        if (!city.trim() && parts.length > 1) setCity(parts[parts.length - 1]);
      }
      setLocMsg(t('Location detected. Drag the map to fine-tune the pin.'));
    } catch (e) {
      setLocMsg(t(geoErrorKey(e)));
    } finally {
      setLocating(false);
    }
  }

  async function handlePinMove({ lat, lng, fromUser }) {
    setDragging(false);
    setLoc({ latitude: lat, longitude: lng });
    if (fromUser && !line.trim()) {
      const detected = await reverseGeocode(lat, lng, lang);
      if (detected) {
        setLine(detected);
        const parts = detected.split(',').map((s) => s.trim()).filter(Boolean);
        if (!city.trim() && parts.length > 1) setCity(parts[parts.length - 1]);
      }
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError(t('Enter your full name.'));
      return;
    }
    if (line.trim().length < 3) {
      setError(t('Enter your full address (house/flat, street, landmark).'));
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setError(t('Enter a valid 6-digit PIN code.'));
      return;
    }
    setSaving(true);
    try {
      const { user: next } = await api.post('/auth/onboarding', {
        name: name.trim(),
        address: {
          line: line.trim(),
          pincode: pincode.trim(),
          city: city.trim(),
          latitude: loc.latitude,
          longitude: loc.longitude,
        },
      });
      updateUser(next);
      navigate('/home', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-dvh bg-paper">
      <header className="flex h-14 items-center justify-between border-b border-line bg-white px-4">
        <Logo size={30} />
        <LanguageToggle />
      </header>
      <main className="mx-auto max-w-xl px-4 py-8">
        <p className="text-sm font-bold text-brand-600">{t('Step 1 of 1 · Your details')}</p>
        <h1 className="mt-1 text-3xl font-extrabold">{t('Complete your profile')}</h1>
        <p className="mt-2 text-[15px] text-muted">
          {t('Tell us your name and address once so booking a mistri takes one tap.')}
        </p>

        <div className="mt-7 rounded-3xl border border-line bg-white p-5 shadow-card md:p-7">
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Field label={t('Full name')} htmlFor="c-name">
              <input
                id="c-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                autoComplete="name"
                autoFocus
                className={inputClass}
                placeholder={t('e.g. Rahul Sharma')}
              />
            </Field>

            <div className="space-y-3 rounded-2xl border border-line bg-paper p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{t('Pin your address on map')}</p>
                  <p className="text-xs text-muted">{t('Search your area or drag the map to pinpoint your exact location.')}</p>
                </div>
                <Button type="button" variant="secondary" size="sm" loading={locating} onClick={detectLocation} icon="locate">
                  {t('Detect')}
                </Button>
              </div>
              <AddressSearch
                placeholder={t('Search area, street, city or PIN…')}
                onSelect={(item) => {
                  setLoc({ latitude: item.lat, longitude: item.lng });
                  setFocus({ lat: item.lat, lng: item.lng, zoom: 16, key: Date.now() });
                  if (!line.trim()) setLine(item.short);
                  if (item.city) setCity(item.city);
                  if (item.pincode) setPincode(item.pincode);
                  setLocMsg(t('Location detected. Drag the map to fine-tune the pin.'));
                }}
              />
              {locMsg && <p className="text-xs font-medium text-brand-700">{locMsg}</p>}
              <div className="h-48 overflow-hidden rounded-xl border border-line">
                <MapView
                  className="h-full"
                  center={[initialLoc.latitude, initialLoc.longitude]}
                  zoom={15}
                  focus={focus}
                  centerPin
                  pinLifted={dragging}
                  onMoveStart={() => setDragging(true)}
                  onMoveEnd={handlePinMove}
                />
              </div>
            </div>

            <Field label={t('Full address')} htmlFor="c-address" hint={t('House/Flat no., street, landmark')}>
              <textarea
                id="c-address"
                rows={2}
                value={line}
                onChange={(e) => setLine(e.target.value)}
                maxLength={240}
                autoComplete="street-address"
                className="w-full resize-none rounded-xl border border-line bg-white p-3.5 text-[15px] outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
                placeholder={t('Flat 204, Shanti Nagar, Near Metro Gate 2')}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('PIN code')} htmlFor="c-pin">
                <input
                  id="c-pin"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={inputClass}
                  placeholder="110001"
                />
              </Field>
              <Field label={t('City / Area')} htmlFor="c-city">
                <input
                  id="c-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={80}
                  autoComplete="address-level2"
                  className={inputClass}
                  placeholder={t('New Delhi')}
                />
              </Field>
            </div>

            {error && <Notice tone="error">{error}</Notice>}

            <Button type="submit" size="lg" variant="accent" className="w-full" loading={saving} iconRight="arrowR">
              {t('Save and continue')}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
