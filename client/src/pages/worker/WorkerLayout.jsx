import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import AppShell, { LanguageToggle } from '../../components/AppShell';
import { Button, Icon, Sheet, cx } from '../../components/ui';
import { DeskProvider, useDesk } from '../../context/DeskContext';
import { categoryById } from '../../lib/constants';
import { formatKm, rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';

const TABS = [
  { to: '/worker', label: 'Home', icon: 'home', end: true },
  { to: '/worker/jobs', label: 'Jobs', icon: 'list' },
  { to: '/worker/earnings', label: 'Earnings', icon: 'wallet' },
  { to: '/worker/subscription', label: 'Subscription', icon: 'crown' },
  { to: '/worker/profile', label: 'Profile', icon: 'user' },
];

function OnlineToggle() {
  const { t } = useI18n();
  const { online, toggling, goOnline, activeJob, ready, connection } = useDesk();
  const locked = Boolean(activeJob) && online;
  const disconnected = !online && (!ready || connection !== 'connected');
  return (
    <button type="button" role="switch" aria-checked={online} disabled={toggling || locked || disconnected} onClick={() => goOnline(!online)}
      title={locked ? t('Finish your current job first') : undefined}
      className={cx('inline-flex h-9 items-center gap-2 rounded-full pl-3 pr-1.5 text-sm font-bold transition-colors disabled:opacity-60', online ? 'bg-brand-600 text-white' : 'bg-sand text-ink-2')}>
      {online ? t('Online') : t('Offline')}
      <span className={cx('relative h-6 w-10 rounded-full transition-colors', online ? 'bg-white/30' : 'bg-line')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', online ? 'left-[18px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

function CountdownRing({ expiresAt, total = 25 }) {
  const [left, setLeft] = useState(() => Math.max(0, (new Date(expiresAt) - Date.now()) / 1000));
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, (new Date(expiresAt) - Date.now()) / 1000)), 200);
    return () => clearInterval(id);
  }, [expiresAt]);
  const r = 26; const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-16 w-16 place-items-center" role="timer" aria-label={`${Math.ceil(left)}s`}>
      <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#e7e0cf" strokeWidth="5" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={left < 8 ? '#c2410c' : '#0f6b60'} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, left / total))} style={{ transition: 'stroke-dashoffset .2s linear' }} />
      </svg>
      <span className="absolute text-lg font-extrabold tabular">{Math.ceil(left)}</span>
    </div>
  );
}

function OfferSheet() {
  const { t } = useI18n();
  const { offers, accept, decline } = useDesk();
  const [busy, setBusy] = useState(false);
  const offer = offers[0];
  useEffect(() => { setBusy(false); }, [offer?._id]);
  if (!offer) return null;
  const cat = categoryById(offer.category);
  return (
    <Sheet open dismissible={false} title={undefined} className="sm:max-w-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{offers.length > 1 ? t('New job request · {n} more waiting', { n: offers.length - 1 }) : t('New job request')}</p>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon name={cat.icon} size={22} /></span>{t(offer.category)}</h2>
        </div>
        <CountdownRing expiresAt={offer.expiresAt} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-brand-50 p-3.5"><p className="text-xs font-semibold text-brand-700">{t('You earn')}</p><p className="mt-0.5 text-3xl font-extrabold tabular text-brand-900">{rupees(offer.budget)}</p></div>
        <div className="rounded-2xl bg-sand p-3.5"><p className="text-xs font-semibold text-muted">{t('Distance')}</p><p className="mt-0.5 text-2xl font-extrabold tabular">{formatKm(offer.distanceKm)}</p><p className="text-xs text-muted">~{offer.etaMinutes} {t('min')}</p></div>
      </div>
      <div className="mt-3 space-y-2 rounded-2xl border border-line p-3.5 text-sm">
        <p className="flex gap-2"><Icon name="pin" size={18} className="mt-0.5 shrink-0 text-brand-600" /><span className="font-medium">{offer.address || t('Pinned location')}</span></p>
        <p className="flex gap-2 text-ink-2"><Icon name="info" size={18} className="mt-0.5 shrink-0 text-muted" /><span>{offer.description}</span></p>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2.5">
        <Button variant="secondary" size="lg" disabled={busy} onClick={() => decline(offer._id)}>{t('Decline')}</Button>
        <Button size="lg" variant="accent" loading={busy} onClick={async () => { setBusy(true); await accept(offer._id); setBusy(false); }}>{t('Accept job')}</Button>
      </div>
    </Sheet>
  );
}

function Inner() {
  const { t } = useI18n();
  return (
    <AppShell tabs={TABS} home="/worker" right={<><OnlineToggle /><LanguageToggle className="hidden sm:inline-flex" /></>}>
      <Outlet />
      <OfferSheet />
      <span className="sr-only">{t('Worker app')}</span>
    </AppShell>
  );
}

export default function WorkerLayout() {
  return <DeskProvider><Inner /></DeskProvider>;
}
