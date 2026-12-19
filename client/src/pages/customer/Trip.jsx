import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import MapView from '../../components/map/MapView';
import MapScreen from '../../components/map/MapScreen';
import ChatSheet from '../../components/Chat';
import { Avatar, Badge, Button, Card, Icon, IconButton, Notice, ReasonSheet, Skeleton, Stars, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { CUSTOMER_CANCEL_REASONS, categoryById } from '../../lib/constants';
import { formatDate, formatKm, formatTime, mmss, rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useToast } from '../../context/ToastContext';
import { vibrate } from '../../lib/alerts';
import useTrip from '../../lib/useTrip';

const STEPS = ['Confirmed', 'On the way', 'Arrived', 'Working'];
const stepIndex = (status) => ({ on_the_way: 1, arrived: 2, in_progress: 3, completed: 4 }[status] ?? 0);
const useNow = (ms = 1000) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
};

export default function Trip() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { t } = useI18n();
  const [chatOpen, setChatOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const { job, setJob, live, error, loading, unread, setChatOpen: markChat } = useTrip(jobId, {
    onNotice: (next, prev, notice) => {
      if (notice === 'worker_cancelled') { toast.warn(t('Your mistri cancelled. We are finding someone else.')); vibrate(); return; }
      if (!prev || prev.status === next.status) {
        if (prev && prev.paymentStatus !== 'paid' && next.paymentStatus === 'paid') toast.ok(t('Payment received. Thank you!'));
        return;
      }
      const name = next.assignedWorker?.name;
      const msg = {
        on_the_way: name && t('{name} accepted and is on the way', { name }),
        arrived: name && t('{name} has arrived. Share your PIN to start.', { name }),
        in_progress: t('Work has started'),
        completed: t('Work completed'),
      }[next.status];
      if (msg) { toast.ok(msg); vibrate(); }
    },
  });

  useEffect(() => { markChat(chatOpen); }, [chatOpen, markChat]);

  const worker = job?.assignedWorker;
  const loc = live || job?.workerLocation;
  const pickup = job?.location;
  const trackable = job && ['on_the_way', 'arrived'].includes(job.status);

  const markers = useMemo(() => {
    if (!pickup) return [];
    const m = [{ id: 'pickup', type: 'pickup', lat: pickup.latitude, lng: pickup.longitude }];
    if (trackable && loc?.latitude != null) m.push({ id: 'worker', type: 'worker', lat: loc.latitude, lng: loc.longitude, label: worker?.name?.split(' ')[0] });
    return m;
  }, [pickup, trackable, loc?.latitude, loc?.longitude, worker?.name]);
  const route = useMemo(() => (job?.status === 'on_the_way' && loc?.latitude != null && pickup ? [[loc.latitude, loc.longitude], [pickup.latitude, pickup.longitude]] : null), [job?.status, loc?.latitude, loc?.longitude, pickup]);
  const fit = useMemo(() => {
    if (!pickup) return null;
    // Only re-frame when the set of tracked points changes materially (the key is rounded in MapView).
    return trackable && loc?.latitude != null ? [[pickup.latitude, pickup.longitude], [loc.latitude, loc.longitude]] : [[pickup.latitude, pickup.longitude]];
  }, [pickup, trackable, loc?.latitude, loc?.longitude]);

  async function cancel(reason) {
    setBusy(true);
    try {
      const { job: next } = await api.patch(`/jobs/${jobId}/cancel`, { reason });
      setJob(next); setCancelOpen(false);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-md space-y-4 p-6">
        <Skeleton className="h-8 w-2/3" /><Skeleton className="h-40 w-full" /><Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (error && !job) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Notice tone="error">{error}</Notice>
        <Button className="mt-4 w-full" variant="secondary" onClick={() => navigate('/home')}>{t('Back to home')}</Button>
      </div>
    );
  }

  const canCancel = ['searching', 'no_workers', 'on_the_way', 'arrived'].includes(job.status);
  const chatAvailable = ['on_the_way', 'arrived', 'in_progress'].includes(job.status) && worker;

  return (
    <>
      <MapScreen
        renderMap={(pad) => <MapView className="h-full" markers={markers} route={route} fit={fit} bottomPadding={pad} center={[pickup.latitude, pickup.longitude]} zoom={15} />}
        overlay={(
          <div className="pointer-events-auto flex items-center justify-between">
            <IconButton icon="chevL" label={t('Back')} onClick={() => navigate('/home')} size={44} />
            {job.status === 'on_the_way' && loc?.updatedAt && <Badge tone="ok" dot className="shadow-card">{t('Live')}</Badge>}
          </div>
        )}
      >
        <div className="p-4 pb-5 md:p-6">
          {job.status === 'searching' && <Searching job={job} />}
          {job.status === 'no_workers' && <NoWorkers job={job} onChange={setJob} />}
          {['on_the_way', 'arrived', 'in_progress'].includes(job.status) && worker && (
            <Tracking job={job} live={live} onChat={() => setChatOpen(true)} unread={unread} />
          )}
          {job.status === 'completed' && <Completed job={job} onChange={setJob} />}
          {job.status.startsWith('cancelled') && <Cancelled job={job} />}

          {job.status !== 'completed' && <JobDetails job={job} />}
          {canCancel && (
            <Button variant="danger" className="mt-4 w-full" onClick={() => setCancelOpen(true)}>
              {job.status === 'no_workers' ? t('Cancel request') : t('Cancel request')}
            </Button>
          )}
          {job.status === 'in_progress' && <p className="mt-4 text-center text-xs text-muted">{t('Work has started, so this request can no longer be cancelled.')}</p>}
        </div>
      </MapScreen>

      <ReasonSheet open={cancelOpen} title={t('Why are you cancelling?')} reasons={CUSTOMER_CANCEL_REASONS} loading={busy}
        confirmLabel={t('Cancel request')} onConfirm={cancel} onClose={() => setCancelOpen(false)}
        text={worker && job.status !== 'searching' ? t('{name} will be told right away.', { name: worker.name }) : undefined} />
      {worker && (
        <ChatSheet open={chatOpen} onClose={() => setChatOpen(false)} jobId={job._id} messages={job.messages} me="customer"
          otherName={worker.name.split(' ')[0]} disabled={!chatAvailable}
          quickReplies={['I am at the gate', 'Please call me', 'How long will you take?', 'Thank you!']} />
      )}
    </>
  );
}

/* ---------- panels ---------- */

function Searching({ job }) {
  const { t } = useI18n();
  const now = useNow();
  const elapsed = Math.max(0, Math.floor((now - new Date(job.requestedAt).getTime()) / 1000));
  const s = job.searching;
  return (
    <div className="text-center" aria-live="polite">
      <div className="relative mx-auto mt-2 grid h-36 w-36 place-items-center">
        {[0, 1, 2].map((i) => (
          <span key={i} className="absolute inset-0 rounded-full border-2 border-brand-500" style={{ animation: `ks-radar 2.4s ${i * 0.8}s infinite ease-out` }} />
        ))}
        <span className="relative grid h-16 w-16 place-items-center rounded-full bg-brand-600 text-white shadow-lg"><Icon name={categoryById(job.category).icon} size={28} /></span>
      </div>
      <h1 className="mt-3 text-xl font-extrabold">{t('Finding your {trade}…', { trade: t(job.category) })}</h1>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted">
        {s?.notified > 0 ? t('Request sent to {n} nearby mistri(s). The first to accept will come to you.', { n: s.notified }) : t('Looking for available mistris near you…')}
      </p>
      <p className="mt-3 text-sm font-semibold text-brand-700 tabular">{mmss(elapsed)}</p>
    </div>
  );
}

function NoWorkers({ job, onChange }) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function retry(budget) {
    setBusy(true);
    try { const { job: next } = await api.post(`/jobs/${job._id}/retry`, budget ? { budget } : {}); onChange(next); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="text-center">
      <div className="mx-auto mt-2 grid h-16 w-16 place-items-center rounded-full bg-saffron-100 text-[#8a5a00]"><Icon name="clock" size={30} /></div>
      <h1 className="mt-3 text-xl font-extrabold">{t('No mistri is free right now')}</h1>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{t('Nobody nearby accepted in time. Try again, or raise your offer to attract someone.')}</p>
      <div className="mt-4 grid gap-2">
        <Button size="lg" loading={busy} onClick={() => retry()} icon="zap">{t('Search again')}</Button>
        <Button size="lg" variant="accent" loading={busy} onClick={() => retry(job.budget + 100)}>{t('Offer {price} and search again', { price: rupees(job.budget + 100) })}</Button>
      </div>
    </div>
  );
}

function WorkerCard({ worker, onChat, unread, phone, showChat }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <Avatar name={worker.name} src={worker.profilePhoto} size={56} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-base font-bold">
          <span className="truncate">{worker.name}</span>
          {worker.isPro && <Badge tone="accent" className="shrink-0 px-2 py-0 text-[11px]">Pro</Badge>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <Stars value={worker.rating} /><span>·</span><span>{worker.completedJobs === 1 ? t('{n} job', { n: 1 }) : t('{n} jobs', { n: worker.completedJobs })}</span><span>·</span><span>{t(worker.category)}</span>
        </p>
      </div>
      {phone && <a href={`tel:+91${phone}`} aria-label={t('Call')} className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100"><Icon name="phone" size={20} /></a>}
      {showChat && (
        <button type="button" onClick={onChat} aria-label={t('Chat')} className="relative grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-white hover:bg-brand-700">
          <Icon name="chat" size={20} />
          {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold">{unread}</span>}
        </button>
      )}
    </div>
  );
}

function Progress({ status }) {
  const { t } = useI18n();
  const idx = stepIndex(status);
  return (
    <div className="mb-4" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={idx}>
      <div className="flex gap-1.5">{STEPS.map((s, i) => <span key={s} className={cx('h-1.5 flex-1 rounded-full transition-colors duration-500', i < idx ? 'bg-brand-600' : 'bg-line')} />)}</div>
      <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-muted">{STEPS.map((s, i) => <span key={s} className={i < idx ? 'text-brand-700' : ''}>{t(s)}</span>)}</div>
    </div>
  );
}

function PinBox({ otp, name }) {
  const { t } = useI18n();
  return (
    <div className="mt-4 rounded-2xl border-2 border-dashed border-saffron-500 bg-saffron-100/60 p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#8a5a00]"><Icon name="lock" size={14} />{t('Start PIN')}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="flex gap-2" aria-label={`PIN ${otp?.split('').join(' ')}`}>
          {(otp || '----').split('').map((d, i) => <span key={i} className="grid h-12 w-10 place-items-center rounded-xl bg-white text-2xl font-extrabold tabular shadow-sm">{d}</span>)}
        </div>
        <p className="max-w-[150px] text-xs leading-snug text-[#7a4f00]">{t('Tell this PIN to {name} only when they reach you.', { name: name.split(' ')[0] })}</p>
      </div>
    </div>
  );
}

function Tracking({ job, live, onChat, unread }) {
  const { t, lang } = useI18n();
  const now = useNow();
  const worker = job.assignedWorker;
  const eta = live?.etaMinutes ?? job.etaMinutes;
  const km = live?.distanceKm ?? job.distanceKm;
  const headline = {
    on_the_way: t('{name} is on the way', { name: worker.name.split(' ')[0] }),
    arrived: t('{name} has arrived', { name: worker.name.split(' ')[0] }),
    in_progress: t('Work in progress'),
  }[job.status];
  const running = job.startedAt ? Math.max(0, Math.floor((now - new Date(job.startedAt).getTime()) / 1000)) : 0;

  return (
    <div>
      <Progress status={job.status} />
      <div className="flex items-end justify-between gap-3" aria-live="polite">
        <div>
          <h1 className="text-xl font-extrabold leading-tight">{headline}</h1>
          {job.status === 'on_the_way' && km != null && <p className="mt-0.5 text-sm text-muted">{formatKm(km)} {t('away')}</p>}
          {job.status === 'arrived' && <p className="mt-0.5 text-sm text-muted">{t('Since {time}', { time: formatTime(job.arrivedAt, lang) })}</p>}
          {job.status === 'in_progress' && <p className="mt-0.5 text-sm text-muted">{t('Started at {time}', { time: formatTime(job.startedAt, lang) })}</p>}
        </div>
        {job.status === 'on_the_way' && eta != null && (
          <div className="rounded-2xl bg-brand-600 px-3.5 py-2 text-center text-white"><p className="text-2xl font-extrabold leading-none tabular">{eta}</p><p className="text-[11px] font-semibold uppercase">{t('min')}</p></div>
        )}
        {job.status === 'in_progress' && <div className="rounded-2xl bg-brand-50 px-3.5 py-2 font-extrabold text-brand-700 tabular">{mmss(running)}</div>}
      </div>
      {['on_the_way', 'arrived'].includes(job.status) && <PinBox otp={job.otp} name={worker.name} />}
      <Card className="mt-4 p-3.5 shadow-none"><WorkerCard worker={worker} phone={worker.phone} onChat={onChat} unread={unread} showChat /></Card>
    </div>
  );
}

function JobDetails({ job }) {
  const { t } = useI18n();
  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-paper p-3.5 text-sm">
      <div className="flex items-start gap-2.5"><Icon name="pin" size={18} className="mt-0.5 shrink-0 text-brand-600" /><p className="font-medium">{job.location.address || t('Pinned location')}</p></div>
      <div className="flex items-start gap-2.5"><Icon name={categoryById(job.category).icon} size={18} className="mt-0.5 shrink-0 text-brand-600" /><p><span className="font-bold">{t(job.category)}</span> — {job.description}</p></div>
      <div className="flex items-center justify-between border-t border-line pt-3">
        <span className="text-muted">{t('Your offer · pay in cash')}</span><span className="text-lg font-extrabold tabular">{rupees(job.budget)}</span>
      </div>
    </div>
  );
}

function Cancelled({ job }) {
  const { t, lang } = useI18n();
  return (
    <div className="text-center">
      <div className="mx-auto mt-2 grid h-16 w-16 place-items-center rounded-full bg-danger-50 text-danger"><Icon name="close" size={30} /></div>
      <h1 className="mt-3 text-xl font-extrabold">{job.status === 'cancelled_by_worker' ? t('Cancelled by the mistri') : t('Request cancelled')}</h1>
      <p className="mt-1 text-sm text-muted">{formatDate(job.createdAt, lang)}{job.cancelReason ? ` · ${t(job.cancelReason)}` : ''}</p>
      <Link to="/home" className="mt-4 block"><Button size="lg" className="w-full" icon="plus">{t('Book again')}</Button></Link>
    </div>
  );
}

const GOOD_TAGS = ['On time', 'Neat work', 'Fair price', 'Polite'];
const BAD_TAGS = ['Came late', 'Poor work', 'Asked for more money', 'Rude'];

function Completed({ job, onChange }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const worker = job.assignedWorker;
  const paid = job.paymentStatus === 'paid';
  const rated = Boolean(job.rating?.score);
  const done = rated || job.rating?.skipped;
  const [score, setScore] = useState(0);
  const [tags, setTags] = useState([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const lastRated = useRef(false);
  useEffect(() => { lastRated.current = rated; }, [rated]);

  async function submit(skip = false) {
    setBusy(true);
    try {
      const text = [...tags.map((x) => t(x)), comment.trim()].filter(Boolean).join(' · ');
      const { job: next } = await api.post(`/jobs/${job._id}/rating`, skip ? { skip: true } : { score, comment: text });
      onChange(next);
      if (!skip) toast.ok(t('Thanks for your feedback!'));
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  const tagList = score >= 4 ? GOOD_TAGS : BAD_TAGS;
  return (
    <div>
      <div className="text-center">
        <div className="anim-pop mx-auto mt-1 grid h-16 w-16 place-items-center rounded-full bg-ok-50 text-ok"><Icon name="check" size={32} strokeWidth={3} /></div>
        <h1 className="mt-3 text-xl font-extrabold">{t('Job completed')}</h1>
        <p className="mt-0.5 text-sm text-muted">{formatDate(job.completedAt, lang)} · {formatTime(job.completedAt, lang)}</p>
      </div>

      <Card className="mt-4 p-4 shadow-none">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-muted">{t('Total')}</span>
          <span className="text-3xl font-extrabold tabular">{rupees(job.finalAmount ?? job.budget)}</span>
        </div>
        {paid
          ? <Notice tone="ok" className="mt-3">{t('Paid in cash. Thank you!')}</Notice>
          : <Notice tone="warn" className="mt-3">{t('Please pay {amount} in cash to {name}. This screen updates when they confirm.', { amount: rupees(job.finalAmount ?? job.budget), name: worker?.name.split(' ')[0] })}</Notice>}
        {worker && <div className="mt-3 border-t border-line pt-3"><WorkerCard worker={worker} /></div>}
      </Card>

      {done ? (
        <div className="mt-4 rounded-2xl bg-brand-50 p-4 text-center">
          {rated ? <><div className="flex justify-center gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={22} fill={n <= job.rating.score ? '#f5a524' : 'none'} className={n <= job.rating.score ? 'text-saffron-500' : 'text-line'} />)}</div><p className="mt-1 text-sm font-semibold text-brand-700">{t('You rated {name}', { name: worker?.name.split(' ')[0] })}</p></> : <p className="text-sm text-muted">{t('Rating skipped')}</p>}
        </div>
      ) : (
        <Card className="mt-4 p-4 shadow-none">
          <p className="text-center text-[15px] font-bold">{t('How was {name}?', { name: worker?.name.split(' ')[0] || t('the mistri') })}</p>
          <div className="mt-2 flex justify-center gap-1.5" role="radiogroup" aria-label={t('Rating')}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={score === n} aria-label={`${n}`} onClick={() => { setScore(n); setTags([]); }} className="p-1 transition-transform hover:scale-110">
                <Icon name="star" size={36} fill={n <= score ? '#f5a524' : 'none'} className={n <= score ? 'text-saffron-500' : 'text-line'} strokeWidth={1.8} />
              </button>
            ))}
          </div>
          {score > 0 && (
            <div className="anim-fade mt-2">
              <div className="flex flex-wrap justify-center gap-1.5">
                {tagList.map((x) => (
                  <button key={x} type="button" aria-pressed={tags.includes(x)} onClick={() => setTags((c) => (c.includes(x) ? c.filter((y) => y !== x) : [...c, x]))}
                    className={cx('rounded-full border px-3 py-1.5 text-xs font-semibold', tags.includes(x) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-2')}>{t(x)}</button>
                ))}
              </div>
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} rows={2} placeholder={t('Add a comment (optional)')}
                className="mt-3 w-full resize-none rounded-xl border border-line p-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15" />
            </div>
          )}
          <Button size="lg" className="mt-3 w-full" disabled={score === 0} loading={busy} onClick={() => submit(false)}>{t('Submit rating')}</Button>
          <Button variant="ghost" className="mt-1 w-full" disabled={busy} onClick={() => submit(true)}>{t('Skip')}</Button>
        </Card>
      )}
      {done && paid && <Button size="lg" className="mt-4 w-full" onClick={() => navigate('/home')}>{t('Done')}</Button>}
    </div>
  );
}
