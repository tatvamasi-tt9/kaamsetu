import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Field, Icon, Notice, Stars, inputClass } from '../components/ui';
import WorkerProfileForm from '../components/WorkerProfileForm';
import { LanguageToggle } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';

export default function Account() {
  const { t } = useI18n();
  const { user, logout, updateUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [line, setLine] = useState(user?.address?.line || '');
  const [pincode, setPincode] = useState(user?.address?.pincode || '');
  const [city, setCity] = useState(user?.address?.city || '');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const isWorker = user?.role === 'worker';
  const wp = user?.workerProfile || {};

  async function saveName(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const { user: next } = await api.patch('/auth/profile', {
        name,
        address: {
          line: line.trim(),
          pincode: pincode.trim(),
          city: city.trim(),
          ...(user?.address?.latitude != null ? { latitude: user.address.latitude, longitude: user.address.longitude } : {}),
        },
      });
      updateUser(next); toast.ok(t('Saved'));
    } catch (err) { toast.error(err.message); } finally { setSaving(false); }
  }

  async function saveWorker(values) {
    const { user: next } = await api.patch('/workers/profile', values);
    updateUser(next); setEditing(false); toast.ok(t('Profile updated'));
  }

  async function signOut() { await logout(); navigate('/', { replace: true }); }

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-extrabold">{t('Profile')}</h1>

      <Card className="flex items-center gap-4 p-5">
        <Avatar name={user?.name || user?.mobileNo} src={wp.profilePhoto} size={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{user?.name || t('KaamSetu user')}</p>
          <p className="text-sm text-muted">+91 {user?.mobileNo}</p>
          <Badge tone="brand" className="mt-1.5 capitalize">{isWorker ? t('Mistri') : t('Customer')}</Badge>
        </div>
      </Card>

      {isWorker && (
        <Card className="p-5">
          <div className="grid grid-cols-3 divide-x divide-line text-center">
            <div><Stars value={wp.rating} size={16} className="justify-center text-lg" /><p className="mt-0.5 text-xs text-muted">{t('{n} ratings', { n: wp.ratingCount || 0 })}</p></div>
            <div><p className="text-lg font-extrabold tabular">{wp.completedJobs || 0}</p><p className="text-xs text-muted">{t('Jobs done')}</p></div>
            <div><p className="text-lg font-extrabold tabular">{wp.experience ?? 0}</p><p className="text-xs text-muted">{t('Years')}</p></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">{(wp.categories || []).map((c) => <Badge key={c} tone="neutral">{t(c)}</Badge>)}</div>
          <Button variant="secondary" className="mt-4 w-full" icon="edit" onClick={() => setEditing((v) => !v)}>{editing ? t('Close editor') : t('Edit profile')}</Button>
          {editing && (
            <div className="mt-5 border-t border-line pt-5">
              <WorkerProfileForm hasLocation initial={{ name: user.name, categories: wp.categories, experience: wp.experience, startingPrice: wp.startingPrice, bio: wp.bio, profilePhoto: wp.profilePhoto }}
                submitLabel={t('Save changes')} onSubmit={saveWorker} />
            </div>
          )}
        </Card>
      )}

      {!isWorker && (
        <Card className="p-5">
          <form onSubmit={saveName} className="space-y-3">
            <Field label={t('Your name')} htmlFor="acc-name"><input id="acc-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={t('Add your name')} /></Field>
            <Field label={t('Full address')} htmlFor="acc-addr"><input id="acc-addr" className={inputClass} value={line} onChange={(e) => setLine(e.target.value)} maxLength={240} placeholder={t('House/Flat no., street, landmark')} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('PIN code')} htmlFor="acc-pin"><input id="acc-pin" inputMode="numeric" maxLength={6} className={inputClass} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="110001" /></Field>
              <Field label={t('City / Area')} htmlFor="acc-city"><input id="acc-city" className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} placeholder={t('New Delhi')} /></Field>
            </div>
            <Button type="submit" loading={saving} disabled={name.trim().length < 2 || line.trim().length < 3 || !/^\d{6}$/.test(pincode.trim())} className="w-full">{t('Save')}</Button>
          </form>
        </Card>
      )}

      <Card className="divide-y divide-line">
        <div className="flex items-center justify-between p-4"><span className="flex items-center gap-2.5 text-[15px] font-semibold"><Icon name="globe" size={18} className="text-muted" />{t('Language')}</span><LanguageToggle /></div>
        <Link to="/" className="flex items-center justify-between p-4 text-[15px] font-semibold"><span className="flex items-center gap-2.5"><Icon name="info" size={18} className="text-muted" />{t('About KaamSetu')}</span><Icon name="chevR" size={18} className="text-muted" /></Link>
      </Card>

      <Notice tone="info">{t('Your phone number is shared with the other person only while a job is active.')}</Notice>
      <Button variant="danger" size="lg" className="w-full" icon="logout" onClick={signOut}>{t('Log out')}</Button>
    </div>
  );
}
