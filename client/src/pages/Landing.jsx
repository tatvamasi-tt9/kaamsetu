import { Link, Navigate } from 'react-router-dom';
import { Badge, Button, Icon, Logo } from '../components/ui';
import { LanguageToggle } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../lib/constants';
import { useI18n } from '../lib/i18n';
import { homeFor } from './Login';

function PhoneMock() {
  const { t } = useI18n();
  return (
    <div className="relative mx-auto w-[280px] rotate-2 rounded-[2.4rem] border-[7px] border-ink bg-ink shadow-2xl sm:w-[300px]" aria-hidden="true">
      <div className="overflow-hidden rounded-[1.9rem] bg-white">
        <div className="relative h-52 bg-[#dfe9df]">
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 280 208" preserveAspectRatio="none">
            <g stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round"><path d="M-10 150 C 60 120, 120 170, 300 110" /><path d="M90 -10 C 100 60, 70 120, 110 220" /><path d="M200 -10 C 190 50, 230 110, 215 220" /></g>
            <g stroke="#f7f3e6" strokeWidth="4" fill="none"><path d="M-10 60 L 300 40" /><path d="M-10 190 L 300 170" /></g>
            <path d="M60 165 C 100 150, 140 120, 190 70" stroke="#0f6b60" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
          </svg>
          <span className="absolute left-[44px] top-[148px] grid h-9 w-9 place-items-center rounded-full border-[3px] border-white bg-brand-600 text-white shadow-lg"><Icon name="wrench" size={16} /></span>
          <span className="absolute left-[176px] top-[36px] drop-shadow-lg"><svg width="30" height="38" viewBox="0 0 36 44"><path d="M18 43C18 43 33 28.5 33 17.5 33 8.9 26.3 2 18 2S3 8.9 3 17.5C3 28.5 18 43 18 43z" fill="#d98a0b" stroke="#fff" strokeWidth="2.5" /><circle cx="18" cy="17.5" r="6" fill="#fff" /></svg></span>
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-end justify-between">
            <div><p className="text-[15px] font-extrabold leading-tight">{t('Ramesh is on the way')}</p><p className="text-xs text-muted">1.2 km {t('away')}</p></div>
            <div className="rounded-xl bg-brand-600 px-3 py-1.5 text-center text-white"><p className="text-lg font-extrabold leading-none">6</p><p className="text-[9px] font-semibold uppercase">{t('min')}</p></div>
          </div>
          <div className="flex gap-1"><span className="h-1.5 flex-1 rounded-full bg-brand-600" /><span className="h-1.5 flex-1 rounded-full bg-brand-600" /><span className="h-1.5 flex-1 rounded-full bg-line" /><span className="h-1.5 flex-1 rounded-full bg-line" /></div>
          <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-saffron-500 bg-saffron-100/60 px-3 py-2">
            <div className="flex gap-1">{['4', '7', '2', '9'].map((d, i) => <span key={i} className="grid h-8 w-7 place-items-center rounded-lg bg-white text-base font-extrabold shadow-sm">{d}</span>)}</div>
            <span className="text-[10px] font-semibold leading-tight text-[#7a4f00]">{t('Start PIN')}</span>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-paper p-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">RK</span>
            <div className="flex-1"><p className="text-sm font-bold leading-tight">Ramesh Kumar</p><p className="text-[11px] text-muted">★ 4.8 · {t('Plumber')}</p></div>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-white"><Icon name="phone" size={14} /></span>
          </div>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { icon: 'pin', title: 'Tell us the work', text: 'Pick a trade, describe the job and drop the pin at your door. Set the price you are happy to pay.' },
  { icon: 'zap', title: 'A mistri accepts', text: 'We ping the nearest available mistris. The first to accept is assigned to you in seconds.' },
  { icon: 'navigation', title: 'Track and verify', text: 'Watch them arrive live on the map. Share your 4-digit PIN to start, then pay cash when it is done.' },
];
const WHY = [
  { icon: 'navigation', title: 'Live tracking', text: 'See your mistri moving on the map with a running ETA.' },
  { icon: 'lock', title: 'PIN-verified start', text: 'Work begins only when you share your secret PIN with the right person.' },
  { icon: 'rupee', title: 'You set the price', text: 'No surprise bills. Pay the agreed amount in cash after the job.' },
  { icon: 'chat', title: 'Chat and call', text: 'Message or call your mistri directly while the job is on.' },
  { icon: 'star', title: 'Ratings that matter', text: 'Rate every job so good work gets noticed and rewarded.' },
  { icon: 'globe', title: 'Hindi and English', text: 'The whole app works in the language you are comfortable with.' },
];
const FAQ = [
  ['How do I pay?', 'You pay the agreed amount in cash directly to the mistri once the work is done. Online payments are coming later.'],
  ['What if nobody accepts my request?', 'We keep searching for a couple of minutes. If no one is free, you can search again or raise your offer to attract someone.'],
  ['What is the start PIN?', 'When a mistri accepts, you get a 4-digit PIN. Share it only when they reach you. It confirms the right person has arrived and the job can begin.'],
  ['Can I cancel?', 'Yes, any time before the work starts. If the mistri cancels, we automatically look for someone else for you.'],
  ['How do I earn as a mistri?', 'Create a free profile, pick your trades and go online. Nearby job requests arrive on your phone. Accept, reach the customer, finish the job and collect your cash.'],
];

export default function Landing() {
  const { t } = useI18n();
  const { user } = useAuth();
  if (user) return <Navigate to={homeFor(user)} replace />;

  return (
    <div className="bg-paper text-ink">
      <header className="sticky top-0 z-50 border-b border-line/70 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Logo size={34} />
          <nav className="ml-8 hidden gap-6 text-sm font-semibold text-ink-2 md:flex" aria-label="Sections">
            <a href="#how" className="hover:text-brand-600">{t('How it works')}</a><a href="#services" className="hover:text-brand-600">{t('Services')}</a><a href="#workers" className="hover:text-brand-600">{t('For mistris')}</a><a href="#faq" className="hover:text-brand-600">{t('FAQ')}</a>
          </nav>
          <div className="ml-auto flex items-center gap-2"><LanguageToggle /><Link to="/login" className="hidden sm:block"><Button variant="primary" size="sm">{t('Log in')}</Button></Link></div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-100/60 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 md:grid-cols-[1.1fr_0.9fr] md:pb-24 md:pt-20">
          <div>
            <Badge tone="accent" className="mb-5"><Icon name="zap" size={13} />{t('Mistri at your door in minutes')}</Badge>
            <h1 className="text-[2.5rem] font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">{t('Skilled hands for every job at home.')}</h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">{t('Book a plumber, electrician, carpenter or helper the way you book a ride. See them coming on the map and pay cash when the work is done.')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login"><Button size="lg" variant="accent" iconRight="arrowR">{t('Book a mistri')}</Button></Link>
              <Link to="/login?role=worker"><Button size="lg" variant="secondary">{t('Earn as a mistri')}</Button></Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-ink-2">
              {['Live tracking', 'PIN-verified start', 'Pay after the job'].map((x) => <li key={x} className="flex items-center gap-1.5"><Icon name="check" size={16} className="text-brand-600" strokeWidth={3} />{t(x)}</li>)}
            </ul>
          </div>
          <div className="relative"><PhoneMock /></div>
        </div>
      </section>

      <section id="services" className="border-y border-line bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-3xl font-extrabold">{t('Every trade you need')}</h2>
          <p className="mt-2 max-w-xl text-muted">{t('From a leaking tap to a full repaint, there is a mistri for it.')}</p>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CATEGORIES.map((c) => (
              <li key={c.id}><Link to="/login" className="group flex flex-col items-start gap-3 rounded-2xl border border-line bg-paper p-4 transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-600 text-white transition-colors group-hover:bg-saffron-500 group-hover:text-ink"><Icon name={c.icon} size={24} /></span>
                <span className="font-bold">{t(c.id)}</span>
              </Link></li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-extrabold">{t('How KaamSetu works')}</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl border border-line bg-white p-6 shadow-card">
              <span className="absolute right-5 top-4 text-6xl font-extrabold text-sand" aria-hidden="true">{i + 1}</span>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name={s.icon} size={24} /></span>
              <h3 className="mt-4 text-lg font-bold">{t(s.title)}</h3><p className="mt-1.5 text-[15px] text-muted">{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-brand-900 py-16 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-3xl font-extrabold">{t('Built for trust')}</h2>
          <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((w) => (
              <li key={w.title} className="flex gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-saffron-400"><Icon name={w.icon} size={22} /></span>
                <div><h3 className="font-bold">{t(w.title)}</h3><p className="mt-1 text-sm text-white/70">{t(w.text)}</p></div></li>
            ))}
          </ul>
        </div>
      </section>

      <section id="workers" className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid items-center gap-8 rounded-[2rem] bg-saffron-100 p-8 md:grid-cols-[1.3fr_1fr] md:p-12">
          <div>
            <h2 className="text-3xl font-extrabold">{t('Are you a mistri or worker?')}</h2>
            <p className="mt-3 max-w-lg text-ink-2">{t('Stop waiting at the chowk. Go online, get job requests near you, and keep every rupee you earn. No joining fee.')}</p>
            <Link to="/login?role=worker" className="mt-6 inline-block"><Button size="lg" iconRight="arrowR">{t('Start earning')}</Button></Link>
          </div>
          <ul className="space-y-3 text-[15px] font-semibold">
            {['Jobs come to your phone', 'You see the price before you accept', 'Cash in hand after every job'].map((x) => <li key={x} className="flex items-center gap-3 rounded-2xl bg-white/80 p-3.5"><Icon name="check" size={18} className="text-brand-600" strokeWidth={3} />{t(x)}</li>)}
          </ul>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 pb-20">
        <h2 className="text-3xl font-extrabold">{t('Questions, answered')}</h2>
        <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">{t(q)}<Icon name="chevD" size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" /></summary><p className="mt-2.5 text-[15px] text-muted">{t(a)}</p></details>
          ))}
        </div>
      </section>

      <footer className="border-t border-line bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-muted sm:flex-row"><Logo size={28} /><p>© {new Date().getFullYear()} KaamSetu. {t('Made for India’s skilled workers.')}</p></div>
      </footer>
    </div>
  );
}
