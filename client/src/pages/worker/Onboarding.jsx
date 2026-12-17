import { useNavigate } from 'react-router-dom';
import { Logo } from '../../components/ui';
import { LanguageToggle } from '../../components/AppShell';
import WorkerProfileForm from '../../components/WorkerProfileForm';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

export default function Onboarding() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();

  async function save(values) {
    const { user: next } = await api.post('/workers/onboarding', values);
    updateUser(next);
    navigate('/worker', { replace: true });
  }

  return (
    <div className="min-h-dvh bg-paper">
      <header className="flex h-14 items-center justify-between border-b border-line bg-white px-4"><Logo size={30} /><LanguageToggle /></header>
      <main className="mx-auto max-w-xl px-4 py-8">
        <p className="text-sm font-bold text-brand-600">{t('Step 1 of 1 · Mistri profile')}</p>
        <h1 className="mt-1 text-3xl font-extrabold">{t('Set up your profile')}</h1>
        <p className="mt-2 text-[15px] text-muted">{t('Customers see this before they accept you. A clear photo and honest details get more jobs.')}</p>
        <div className="mt-7 rounded-3xl border border-line bg-white p-5 shadow-card md:p-7">
          <WorkerProfileForm initial={{ name: user?.name }} submitLabel={t('Save and start earning')} onSubmit={save} />
        </div>
      </main>
    </div>
  );
}
