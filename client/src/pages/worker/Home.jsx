import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import MapView from '../../components/map/MapView';
import MapScreen from '../../components/map/MapScreen';
import ChatSheet from '../../components/Chat';
import { Avatar, Badge, Button, Card, ConfirmSheet, Icon, Notice, ReasonSheet, cx } from '../../components/ui';
import { useDesk } from '../../context/DeskContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { WORKER_CANCEL_REASONS, categoryById } from '../../lib/constants';
import { formatDate, formatKm, formatTime, mmss, rupees } from '../../lib/format';
import { haversineKm, mapsDirectionsUrl } from '../../lib/geo';
import { useI18n } from '../../lib/i18n';

const useNow = (ms = 1000) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
};

export default function WorkerHome() {
  const { t } = useI18n();
  const desk = useDesk();
  const { activeJob: job, position, online } = desk;
  const pickup = job?.location;

  const markers = useMemo(() => {
    const m = [];
    if (position) m.push({ id: 'me', type: job ? 'worker' : 'me', lat: position.latitude, lng: position.longitude });
    if (pickup && job.status !== 'completed') m.push({ id: 'pickup', type: 'pickup', lat: pickup.latitude, lng: pickup.longitude });
    return m;
  }, [position, pickup, job]);
  const route = useMemo(() => (job && pickup && position && job.status === 'on_the_way' ? [[position.latitude, position.longitude], [pickup.latitude, pickup.longitude]] : null), [job, pickup, position]);
  const fit = useMemo(() => {
    if (pickup && position && job.status === 'on_the_way') return [[position.latitude, position.longitude], [pickup.latitude, pickup.longitude]];
    if (pickup) return [[pickup.latitude, pickup.longitude]];
    return null;
  }, [pickup, position, job?.status]);
  const [focus, setFocus] = useState(null);
  useEffect(() => { if (position && !job && !focus) setFocus({ lat: position.latitude, lng: position.longitude, zoom: 15, key: 'init' }); }, [position, job, focus]);

  return (
    <MapScreen
      renderMap={(pad) => <MapView className="h-full" markers={markers} route={route} fit={job ? fit : null} focus={focus} center={position ? [position.latitude, position.longitude] : undefined} zoom={15} bottomPadding={pad} />}
      overlay={!job && position && (
        <div className="pointer-events-auto flex justify-end">
          <button type="button" aria-label={t('Centre on me')} onClick={() => setFocus({ lat: position.latitude, lng: position.longitude, zoom: 16, key: Date.now() })} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white shadow-card"><Icon name="locate" size={20} /></button>
        </div>
      )}
    >
      <div className="p-4 pb-5 md:p-6">{job ? <ActiveJob key={job._id} /> : <Idle online={online} />}</div>
    </MapScreen>
  );
}

function Idle({ online }) {
  const { t, lang } = useI18n();
  const { goOnline, toggling, ready, connection, subscription } = useDesk();
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get('/workers/earnings').then(setStats).catch(() => {}); }, []);

  return (
    <div>
      {online ? (
        <div className="text-center" aria-live="polite">
          <div className="relative mx-auto mt-1 grid h-28 w-28 place-items-center">
            {[0, 1].map((i) => <span key={i} className="absolute inset-0 rounded-full border-2 border-brand-500" style={{ animation: `ks-radar 2.6s ${i * 1.3}s infinite ease-out` }} />)}
            <span className="relative grid h-14 w-14 place-items-center rounded-full bg-brand-600 text-white"><Icon name="zap" size={26} /></span>
          </div>
          <h1 className="mt-2 text-xl font-extrabold">{t('You are online')}</h1>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{t('Stay on this screen. New jobs near you will pop up with a sound.')}</p>
          <Button variant="secondary" className="mt-3" loading={toggling} onClick={() => goOnline(false)} icon="power">{t('Go offline')}</Button>
        </div>
      ) : (
        <div className="text-center">
          <div className="mx-auto mt-1 grid h-16 w-16 place-items-center rounded-full bg-sand text-muted"><Icon name="power" size={28} /></div>
          <h1 className="mt-3 text-xl font-extrabold">{t('You are offline')}</h1>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{t('Go online to start receiving job requests from customers near you.')}</p>
          <Button size="lg" variant="accent" className="mt-4 w-full" loading={toggling} disabled={!ready || connection !== 'connected'} onClick={() => goOnline(true)} icon="power">{t('Go online')}</Button>
          {connection !== 'connected' && <p className="mt-2 text-xs text-muted">{t('Connecting…')}</p>}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Card className="p-3.5 shadow-none"><p className="text-xs font-semibold text-muted">{t('Today')}</p><p className="mt-0.5 text-2xl font-extrabold tabular">{stats ? rupees(stats.today.amount) : '—'}</p></Card>
        <Card className="p-3.5 shadow-none"><p className="text-xs font-semibold text-muted">{t('Jobs today')}</p><p className="mt-0.5 text-2xl font-extrabold tabular">{stats ? stats.today.jobs : '—'}</p></Card>
      </div>
      {subscription && (
        <Card className="mt-3 flex items-center justify-between gap-3 p-3.5 shadow-none">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', subscription.isPro ? 'bg-saffron-100 text-[#8a5a00]' : 'bg-sand text-ink-2')}>
              <Icon name="crown" size={18} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {subscription.isPro ? t('Pro Plan') : t('Free Plan')}
                <span className="ml-1.5 text-xs font-semibold text-muted">
                  {subscription.isPro
                    ? (subscription.expiresAt ? `· ${t('Valid until {date}', { date: formatDate(subscription.expiresAt, lang) })}` : '')
                    : `· ${subscription.leadsUsed}/${subscription.monthlyLeadLimit} ${t('leads')}`}
                </span>
              </p>
              {!subscription.isPro && subscription.leadsRemaining === 0 && (
                <p className="text-xs font-semibold text-danger">{t('Monthly limit reached')}</p>
              )}
            </div>
          </div>
          <Link to="/worker/subscription" className="shrink-0 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100">
            {subscription.isPro ? t('Manage') : t('Upgrade')}
          </Link>
        </Card>
      )}
    </div>
  );
}

function ActiveJob() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { activeJob: job, position, advance, collectCash, cancelJob, unread, setChatOpen } = useDesk();
  const now = useNow();
  const [chat, setChat] = useState(false);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'arrive' | 'complete' | 'cash'
  const [cancelOpen, setCancelOpen] = useState(false);
  const [pinError, setPinError] = useState('');

  useEffect(() => { setChatOpen(chat); }, [chat, setChatOpen]);

  const cat = categoryById(job.category);
  const km = position ? haversineKm(position, job.location) : null;
  const run = job.startedAt ? Math.max(0, Math.floor((now - new Date(job.startedAt).getTime()) / 1000)) : 0;
  const amount = job.finalAmount ?? job.budget;
  const customerName = job.customer?.name || t('Customer');

  async function step(fn) {
    setBusy(true);
    try { await fn(); } catch { /* toast shown by desk */ } finally { setBusy(false); setConfirm(null); }
  }
  async function startWork() {
    setPinError('');
    setBusy(true);
    try { await advance(job._id, pin); setPin(''); } catch (e) { setPinError(e.message || t('Wrong PIN')); } finally { setBusy(false); }
  }

  const headline = { on_the_way: t('Head to the customer'), arrived: t('Start the job with the PIN'), in_progress: t('Work in progress'), completed: t('Collect payment') }[job.status];

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Badge tone={job.status === 'completed' ? 'accent' : 'brand'} dot>{{ on_the_way: t('On the way'), arrived: t('Arrived'), in_progress: t('Working'), completed: t('Completed') }[job.status]}</Badge>
          <h1 className="mt-1.5 text-xl font-extrabold leading-tight">{headline}</h1>
          {job.status === 'on_the_way' && km != null && <p className="mt-0.5 text-sm text-muted">{formatKm(km)} · ~{Math.max(1, Math.round((km / 22) * 60))} {t('min')}</p>}
          {job.status === 'in_progress' && <p className="mt-0.5 text-sm text-muted">{t('Started at {time}', { time: formatTime(job.startedAt, lang) })}</p>}
        </div>
        {job.status === 'in_progress' && <div className="rounded-2xl bg-brand-50 px-3.5 py-2 font-extrabold tabular text-brand-700">{mmss(run)}</div>}
        {job.status !== 'in_progress' && job.status !== 'completed' && <div className="text-right"><p className="text-xs font-semibold text-muted">{t('You earn')}</p><p className="text-2xl font-extrabold tabular">{rupees(job.budget)}</p></div>}
      </div>

      {job.status !== 'completed' && (
        <div className="mt-4 space-y-2.5 rounded-2xl bg-paper p-3.5 text-sm">
          <p className="flex gap-2.5"><Icon name="pin" size={18} className="mt-0.5 shrink-0 text-brand-600" /><span className="font-medium">{job.location.address || t('Pinned location')}</span></p>
          <p className="flex gap-2.5"><Icon name={cat.icon} size={18} className="mt-0.5 shrink-0 text-brand-600" /><span>{job.description}</span></p>
          <div className="flex items-center gap-3 border-t border-line pt-2.5">
            <Avatar name={customerName} size={36} />
            <p className="min-w-0 flex-1 truncate font-bold">{customerName}</p>
            {job.customer?.phone && <a href={`tel:+91${job.customer.phone}`} aria-label={t('Call')} className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-700"><Icon name="phone" size={18} /></a>}
            {job.status !== 'completed' && (
              <button type="button" onClick={() => setChat(true)} aria-label={t('Chat')} className="relative grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-white">
                <Icon name="chat" size={18} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold">{unread}</span>}
              </button>
            )}
          </div>
        </div>
      )}

      {job.status === 'on_the_way' && (
        <div className="mt-4 grid gap-2.5">
          <a href={mapsDirectionsUrl(job.location.latitude, job.location.longitude)} target="_blank" rel="noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-white text-[15px] font-semibold hover:bg-sand"><Icon name="navigation" size={18} />{t('Open in Google Maps')}</a>
          <Button size="lg" onClick={() => (km != null && km > 0.5 ? setConfirm('arrive') : step(() => advance(job._id)))} loading={busy && !confirm}>{t("I've arrived")}</Button>
        </div>
      )}

      {job.status === 'arrived' && (
        <div className="mt-4">
          <label htmlFor="pin" className="text-sm font-bold">{t('Ask {name} for the 4-digit PIN', { name: customerName.split(' ')[0] })}</label>
          <input id="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={pin} placeholder="••••"
            onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, 4)); setPinError(''); }}
            className={cx('mt-1.5 h-16 w-full rounded-2xl border-2 bg-white text-center text-4xl font-extrabold tracking-[0.5em] tabular outline-none focus:ring-4 focus:ring-brand-500/15', pinError ? 'border-danger' : 'border-line focus:border-brand-500')} />
          {pinError && <p className="mt-1.5 text-sm font-medium text-danger" role="alert">{pinError}</p>}
          <Button size="lg" className="mt-3 w-full" disabled={pin.length !== 4} loading={busy} onClick={startWork}>{t('Start work')}</Button>
        </div>
      )}

      {job.status === 'in_progress' && <Button size="lg" variant="accent" className="mt-4 w-full" loading={busy && !confirm} onClick={() => setConfirm('complete')}>{t('Complete job')}</Button>}

      {job.status === 'completed' && (
        <div>
          <div className="mt-4 rounded-2xl bg-saffron-100 p-5 text-center">
            <p className="text-sm font-semibold text-[#7a4f00]">{t('Collect cash from {name}', { name: customerName.split(' ')[0] })}</p>
            <p className="mt-1 text-5xl font-extrabold tabular text-ink">{rupees(amount)}</p>
          </div>
          <Button size="lg" className="mt-4 w-full" loading={busy && !confirm} onClick={() => setConfirm('cash')} icon="check">{t('Cash received')}</Button>
          <p className="mt-2 text-center text-xs text-muted">{t('Tap only after you have the money in hand.')}</p>
        </div>
      )}

      {['on_the_way', 'arrived'].includes(job.status) && <Button variant="danger" className="mt-3 w-full" onClick={() => setCancelOpen(true)}>{t('Cancel this job')}</Button>}
      {job.status === 'in_progress' && <Notice tone="info" className="mt-4">{t('The customer cannot cancel now. Take photos of the finished work if you can.')}</Notice>}

      <ConfirmSheet open={confirm === 'arrive'} tone="primary" title={t('Are you at the location?')} text={t('You look {d} away from the pin. Mark as arrived anyway?', { d: km != null ? formatKm(km) : '' })} confirmLabel={t('Yes, I have arrived')} cancelLabel={t('Not yet')} loading={busy} onConfirm={() => step(() => advance(job._id))} onClose={() => setConfirm(null)} />
      <ConfirmSheet open={confirm === 'complete'} tone="primary" title={t('Mark the job as completed?')} text={t('The customer will be asked to pay {amount} in cash.', { amount: rupees(amount) })} confirmLabel={t('Yes, completed')} cancelLabel={t('Not yet')} loading={busy} onConfirm={() => step(() => advance(job._id))} onClose={() => setConfirm(null)} />
      <ConfirmSheet open={confirm === 'cash'} tone="primary" title={t('Did you receive {amount}?', { amount: rupees(amount) })} confirmLabel={t('Yes, cash received')} cancelLabel={t('Not yet')} loading={busy} onConfirm={() => step(() => collectCash(job._id))} onClose={() => setConfirm(null)} />
      <ReasonSheet open={cancelOpen} title={t('Why are you cancelling?')} reasons={WORKER_CANCEL_REASONS} loading={busy} confirmLabel={t('Cancel this job')}
        text={t('The customer will be told and we will find them another mistri. Frequent cancellations lower your visibility.')}
        onConfirm={async (reason) => { setBusy(true); try { await cancelJob(job._id, reason); toast.info(t('Job cancelled')); } catch { /* toast */ } finally { setBusy(false); setCancelOpen(false); } }} onClose={() => setCancelOpen(false)} />
      <ChatSheet open={chat} onClose={() => setChat(false)} jobId={job._id} messages={job.messages || []} me="worker" otherName={customerName.split(' ')[0]}
        disabled={!['on_the_way', 'arrived', 'in_progress'].includes(job.status)} quickReplies={['I am on my way', 'I have reached', 'Please share the exact location', 'Running 5 minutes late']} />
    </div>
  );
}
