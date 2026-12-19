import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, Icon, Notice, Sheet, Skeleton, cx } from '../../components/ui';
import { useDesk } from '../../context/DeskContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate, rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';

const PRO_PERKS = [
  'Unlimited job leads every month',
  'Priority listing in nearby job matching',
  'Pro badge for higher customer visibility',
];

const FREE_PERKS = [
  'Up to 5 job leads per month',
  'Standard listing in nearby matching',
  'Cash payments directly from customers',
];

export default function WorkerSubscription() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { setSubscription } = useDesk();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/workers/subscription');
      setData(res);
      if (res.subscription) setSubscription(res.subscription);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [setSubscription]);

  useEffect(() => { load(); }, [load]);

  async function confirmSubscribe() {
    setPaying(true);
    try {
      // Simulated payment delay for prototype UX; replace with Razorpay checkout later.
      await new Promise((r) => setTimeout(r, 700));
      const res = await api.post('/workers/subscription/subscribe', { plan: 'pro' });
      setData((prev) => ({
        ...prev,
        subscription: res.subscription,
        history: res.historyItem ? [res.historyItem, ...(prev?.history || []).map((h) => (h.status === 'active' ? { ...h, status: 'expired' } : h))] : prev?.history || [],
      }));
      if (res.subscription) setSubscription(res.subscription);
      setConfirmOpen(false);
      toast.ok(t('Pro plan activated! Unlimited job leads unlocked.'));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setPaying(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-36 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <Notice tone="error">{error}</Notice>
        <Button variant="secondary" onClick={load}>{t('Try again')}</Button>
      </div>
    );
  }

  const sub = data?.subscription || { plan: 'free', isPro: false, status: 'active', leadsUsed: 0, monthlyLeadLimit: 5, leadsRemaining: 5 };
  const history = data?.history || [];
  const usedPct = sub.isPro ? 100 : Math.min(100, Math.round(((sub.leadsUsed || 0) / (sub.monthlyLeadLimit || 5)) * 100));

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">{t('Subscription')}</h1>
          <p className="mt-0.5 text-sm text-muted">{t('Choose a plan that fits your work volume.')}</p>
        </div>
        <Badge tone={sub.isPro ? 'accent' : 'neutral'} dot className="px-3 py-1 text-xs">
          {sub.isPro ? t('Pro Plan · Active') : t('Free Plan · Active')}
        </Badge>
      </div>

      {/* Current Plan & Monthly Usage */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={cx('grid h-12 w-12 place-items-center rounded-2xl', sub.isPro ? 'bg-saffron-100 text-[#8a5a00]' : 'bg-sand text-ink-2')}>
              <Icon name="crown" size={24} />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('Current plan')}</p>
              <p className="text-xl font-extrabold">{sub.isPro ? t('KaamSetu Pro') : t('KaamSetu Free')}</p>
              <p className="text-xs text-muted">
                {sub.isPro && sub.expiresAt
                  ? t('Valid until {date}', { date: formatDate(sub.expiresAt, lang) })
                  : t('Resets on the 1st of every month')}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs font-semibold text-muted">{t('Leads this month')}</p>
            <p className="text-2xl font-extrabold tabular">
              {sub.isPro ? `${sub.leadsUsed} · ∞` : `${sub.leadsUsed} / ${sub.monthlyLeadLimit}`}
            </p>
          </div>
        </div>

        {!sub.isPro && (
          <div className="mt-4">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand">
              <div
                className={cx('h-full rounded-full transition-all', sub.leadsRemaining === 0 ? 'bg-danger' : 'bg-brand-600')}
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-medium text-muted">
              {sub.leadsRemaining > 0
                ? t('{n} free lead(s) remaining this month.', { n: sub.leadsRemaining })
                : t('Monthly free limit reached. Upgrade to Pro for unlimited job leads.')}
            </p>
          </div>
        )}
      </Card>

      {/* Plans Comparison */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className={cx('flex flex-col justify-between p-5', !sub.isPro && 'ring-2 ring-brand-600/20')}>
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{t('Free')}</h2>
              {!sub.isPro && <Badge tone="brand">{t('Current')}</Badge>}
            </div>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold tabular">{rupees(0)}</span>
              <span className="text-sm text-muted">/ {t('month')}</span>
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-2">
              {FREE_PERKS.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <Icon name="check" size={16} className="mt-0.5 shrink-0 text-brand-600" />
                  <span>{t(p)}</span>
                </li>
              ))}
            </ul>
          </div>
          <Button variant="secondary" className="mt-5 w-full" disabled>
            {!sub.isPro ? t('Active plan') : t('Free tier')}
          </Button>
        </Card>

        <Card className={cx('flex flex-col justify-between border-saffron-400 bg-gradient-to-b from-saffron-100/35 to-white p-5', sub.isPro && 'ring-2 ring-saffron-500/40')}>
          <div>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-lg font-extrabold">
                <Icon name="crown" size={18} className="text-saffron-600" />
                {t('Pro')}
              </h2>
              <Badge tone="accent">{sub.isPro ? t('Active') : t('Recommended')}</Badge>
            </div>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold tabular">{rupees(199)}</span>
              <span className="text-sm text-muted">/ {t('month')}</span>
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-2">
              {PRO_PERKS.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <Icon name="check" size={16} className="mt-0.5 shrink-0 text-brand-600" />
                  <span>{t(p)}</span>
                </li>
              ))}
            </ul>
          </div>
          <Button variant="accent" size="lg" className="mt-5 w-full" onClick={() => setConfirmOpen(true)} icon="crown">
            {sub.isPro ? t('Extend Pro (+30 days)') : t('Subscribe to Pro')}
          </Button>
        </Card>
      </div>

      {/* Subscription History */}
      <section className="space-y-2.5">
        <h2 className="text-base font-extrabold">{t('Subscription history')}</h2>
        {history.length === 0 ? (
          <Card className="p-5 text-center text-sm text-muted">
            {t('No Pro subscriptions yet. Upgrade anytime to unlock unlimited leads.')}
          </Card>
        ) : (
          <Card className="divide-y divide-line">
            {history.map((item) => (
              <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold capitalize">{item.plan} {t('Plan')}</p>
                    <Badge tone={item.status === 'active' ? 'ok' : 'neutral'}>{t(item.status)}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatDate(item.startedAt, lang)}
                    {item.expiresAt ? ` → ${formatDate(item.expiresAt, lang)}` : ''}
                    {item.paymentRef ? ` · ${item.paymentRef}` : ''}
                  </p>
                </div>
                <p className="text-base font-extrabold tabular">{rupees(item.amount)}</p>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* Confirmation & Simulated Payment Modal */}
      <Sheet open={confirmOpen} onClose={() => !paying && setConfirmOpen(false)} title={t('Confirm Pro Subscription')} className="sm:max-w-md">
        <div className="space-y-4">
          <div className="rounded-2xl bg-paper p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-muted">{t('Plan')}</span>
              <span className="font-extrabold">{t('KaamSetu Pro (30 days)')}</span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
              <span className="text-sm font-semibold text-muted">{t('Amount')}</span>
              <span className="text-2xl font-extrabold tabular">{rupees(199)}</span>
            </div>
          </div>

          <Notice tone="info">
            {t('Prototype mode: This simulates payment confirmation with no real money charged.')}
          </Notice>

          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" size="lg" disabled={paying} onClick={() => setConfirmOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button variant="accent" size="lg" loading={paying} onClick={confirmSubscribe}>
              {t('Pay {amount}', { amount: rupees(199) })}
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
