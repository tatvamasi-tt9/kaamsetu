import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Icon, Notice, Stars } from '../components/ui';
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
  const [editing, setEditing] = useState(false);
  const isWorker = user?.role === 'worker';
  const wp = user?.workerProfile || {};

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

      {isWorker ? (
        <>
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

          <Card className="divide-y divide-line">
            <div className="flex items-center justify-between p-4"><span className="flex items-center gap-2.5 text-[15px] font-semibold"><Icon name="globe" size={18} className="text-muted" />{t('Language')}</span><LanguageToggle /></div>
            <Link to="/" className="flex items-center justify-between p-4 text-[15px] font-semibold"><span className="flex items-center gap-2.5"><Icon name="info" size={18} className="text-muted" />{t('About KaamSetu')}</span><Icon name="chevR" size={18} className="text-muted" /></Link>
          </Card>

          <Notice tone="info">{t('Your phone number is shared with the other person only while a job is active.')}</Notice>
          <Button variant="danger" size="lg" className="w-full" icon="logout" onClick={signOut}>{t('Log out')}</Button>
        </>
      ) : (
        <>
          {user?.address?.line && (
            <Card className="flex items-start gap-3 p-4">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600">
                <Icon name="pin" size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('Saved address details')}</p>
                <p className="mt-0.5 text-[15px] font-semibold leading-snug">{user.address.line}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {[user.address.city, user.address.pincode].filter(Boolean).join(' · ')}
                </p>
              </div>
            </Card>
          )}

          <Card>
            <Link to="/home/settings" className="flex items-center justify-between p-4 transition-colors hover:bg-sand/50">
              <span className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-sand text-ink-2">
                  <Icon name="settings" size={20} />
                </span>
                <span>
                  <span className="block text-[15px] font-bold">{t('Settings')}</span>
                  <span className="block text-xs text-muted">{t('Manage profile, language & account')}</span>
                </span>
              </span>
              <Icon name="chevR" size={18} className="text-muted" />
            </Link>
          </Card>
        </>
      )}
    </div>
  );
}
