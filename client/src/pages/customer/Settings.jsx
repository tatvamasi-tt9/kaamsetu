import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../../components/AppShell';
import AddressSearch from '../../components/map/AddressSearch';
import { Button, Card, ConfirmSheet, Field, Icon, IconButton, Notice, inputClass } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

export default function CustomerSettings() {
  const { t } = useI18n();
  const { user, logout, updateUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [line, setLine] = useState(user?.address?.line || '');
  const [pincode, setPincode] = useState(user?.address?.pincode || '');
  const [city, setCity] = useState(user?.address?.city || '');
  const [coords, setCoords] = useState(
    user?.address?.latitude != null && user?.address?.longitude != null
      ? { latitude: user.address.latitude, longitude: user.address.longitude }
      : null,
  );
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const { user: next } = await api.patch('/auth/profile', {
        name: name.trim(),
        address: {
          line: line.trim(),
          pincode: pincode.trim(),
          city: city.trim(),
          ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
        },
      });
      updateUser(next);
      setEditing(false);
      toast.ok(t('Profile updated'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await logout();
    navigate('/', { replace: true });
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await api.delete('/auth/account');
      updateUser(null);
      toast.info(t('Account deleted'));
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-6">
      <div className="flex items-center gap-3">
        <IconButton icon="chevL" label={t('Back')} onClick={() => navigate('/home/profile')} size={40} />
        <h1 className="text-2xl font-extrabold">{t('Settings')}</h1>
      </div>

      <section className="space-y-2">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-muted">{t('General settings')}</h2>
        <Card className="divide-y divide-line">
          <div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="flex w-full items-center justify-between p-4 text-left text-[15px] font-semibold transition-colors hover:bg-sand/50"
            >
              <span className="flex items-center gap-2.5">
                <Icon name="edit" size={18} className="text-muted" />
                {t('Edit profile')}
              </span>
              <Icon name={editing ? 'chevD' : 'chevR'} size={18} className="text-muted" />
            </button>

            {editing && (
              <form onSubmit={saveProfile} className="space-y-3 border-t border-line bg-paper/60 p-4">
                <Field label={t('Full name')} htmlFor="set-name">
                  <input id="set-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={t('Add your name')} />
                </Field>
                <Field label={t('Full address')} htmlFor="set-addr">
                  <AddressSearch
                    id="set-addr"
                    value={line}
                    onChange={setLine}
                    onSelect={(item) => {
                      setLine(item.short);
                      if (item.city) setCity(item.city);
                      if (item.pincode) setPincode(item.pincode);
                      setCoords({ latitude: item.lat, longitude: item.lng });
                    }}
                    placeholder={t('Search area, street, city or PIN…')}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('PIN code')} htmlFor="set-pin">
                    <input id="set-pin" inputMode="numeric" maxLength={6} className={inputClass} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="110001" />
                  </Field>
                  <Field label={t('City / Area')} htmlFor="set-city">
                    <input id="set-city" className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} placeholder={t('New Delhi')} />
                  </Field>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => setEditing(false)}>{t('Close')}</Button>
                  <Button type="submit" loading={saving} disabled={name.trim().length < 2 || line.trim().length < 3 || !/^\d{6}$/.test(pincode.trim())} className="flex-1">{t('Save changes')}</Button>
                </div>
              </form>
            )}
          </div>

          <div className="flex items-center justify-between p-4">
            <span className="flex items-center gap-2.5 text-[15px] font-semibold">
              <Icon name="globe" size={18} className="text-muted" />
              {t('Language')}
            </span>
            <LanguageToggle />
          </div>
        </Card>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-muted">{t('Others')}</h2>
        <Card className="divide-y divide-line">
          <Link to="/" className="flex items-center justify-between p-4 text-[15px] font-semibold transition-colors hover:bg-sand/50">
            <span className="flex items-center gap-2.5">
              <Icon name="info" size={18} className="text-muted" />
              {t('About KaamSetu')}
            </span>
            <Icon name="chevR" size={18} className="text-muted" />
          </Link>

          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center justify-between p-4 text-left text-[15px] font-semibold transition-colors hover:bg-sand/50"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="logout" size={18} className="text-muted" />
              {t('Log out')}
            </span>
            <Icon name="chevR" size={18} className="text-muted" />
          </button>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="flex w-full items-center justify-between p-4 text-left text-[15px] font-semibold text-danger transition-colors hover:bg-danger-50"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="trash" size={18} />
              {t('Delete account')}
            </span>
            <Icon name="chevR" size={18} />
          </button>
        </Card>
      </section>

      <Notice tone="info">{t('Your phone number is shared with the other person only while a job is active.')}</Notice>

      <ConfirmSheet
        open={deleteOpen}
        tone="danger"
        title={t('Delete your account?')}
        text={t('This permanently deletes your profile and saved address. You will be logged out.')}
        confirmLabel={t('Yes, delete account')}
        cancelLabel={t('Keep it')}
        loading={deleting}
        onConfirm={deleteAccount}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
