import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Field, Icon, Logo, Notice, Segmented, inputClass } from '../components/ui';
import { LanguageToggle } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../lib/i18n';

export const homeFor = (user) => {
  if (user.role === 'worker') return user.profileCompleted ? '/worker' : '/worker/onboarding';
  return user.profileCompleted ? '/home' : '/onboarding';
};

export default function Login() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, login } = useAuth();
  const [role, setRole] = useState(params.get('role') === 'worker' ? 'worker' : 'customer');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  async function submit(e) {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(mobile)) { setError(t('Enter a valid 10-digit mobile number.')); return; }
    setError(''); setLoading(true);
    try {
      const { user: u } = await login(mobile, role);
      if (u.role !== role) toast.info(u.role === 'worker' ? t('This number is registered as a mistri, so we opened the mistri app.') : t('This number is registered as a customer, so we opened the customer app.'));
      navigate(homeFor(u), { replace: true });
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light size={40} />
        <div className="relative z-10 max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight">{t('The right mistri, one tap away.')}</h2>
          <ul className="mt-8 space-y-4 text-[15px] text-white/85">
            {['See who is nearby and track them live', 'Fair price you set, paid in cash after the job', 'Work starts only with your secret PIN'].map((x) => (
              <li key={x} className="flex gap-3"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-saffron-500 text-ink"><Icon name="check" size={14} strokeWidth={3} /></span>{t(x)}</li>
            ))}
          </ul>
        </div>
        <svg className="absolute -bottom-10 -right-10 h-96 w-96 text-white/5" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 42c4-14 12-20 26-20s22 6 26 20" /><path d="M6 46h52" /></svg>
        <p className="relative z-10 text-sm text-white/60">© {new Date().getFullYear()} KaamSetu</p>
      </aside>

      <main className="flex flex-col">
        <header className="flex h-14 items-center justify-between px-4 lg:px-8">
          <Link to="/" aria-label="KaamSetu" className="lg:invisible"><Logo size={30} /></Link>
          <LanguageToggle />
        </header>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-12">
          <h1 className="text-3xl font-extrabold">{t('Welcome to KaamSetu')}</h1>
          <p className="mt-1.5 text-[15px] text-muted">{t('Log in or create an account with your mobile number.')}</p>

          <Segmented className="mt-7 w-full [&>button]:flex-1" label={t('I am a')} value={role} onChange={setRole}
            options={[{ value: 'customer', label: t('Customer') }, { value: 'worker', label: t('Mistri / Worker') }]} />

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <Field label={t('Mobile number')} htmlFor="mobile" error={error}>
              <div className="flex gap-2">
                <span className="grid h-12 place-items-center rounded-xl border border-line bg-sand px-3.5 text-[15px] font-semibold text-ink-2">+91</span>
                <input id="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus maxLength={10} value={mobile} placeholder="98765 43210"
                  onChange={(e) => { setMobile(e.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }} className={inputClass} aria-invalid={Boolean(error)} />
              </div>
            </Field>
            <Button type="submit" size="lg" variant="accent" className="w-full" loading={loading} iconRight="arrowR">{role === 'worker' ? t('Continue as mistri') : t('Continue')}</Button>
          </form>
          <Notice tone="info" className="mt-5">{t('OTP verification is coming soon. For now, just enter your number to continue.')}</Notice>
          <p className="mt-6 text-center text-xs text-muted">{t('By continuing you agree to our Terms and Privacy Policy.')}</p>
        </div>
      </main>
    </div>
  );
}
