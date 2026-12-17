import { useEffect, useState } from 'react';
import { Card, EmptyState, Notice, Skeleton, Stars } from '../../components/ui';
import { api } from '../../lib/api';
import { formatTime, rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';

export default function Earnings() {
  const { t, lang } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/workers/earnings').then(setData).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="mx-auto max-w-2xl p-4"><Notice tone="error">{error}</Notice></div>;
  if (!data) return <div className="mx-auto max-w-2xl space-y-3 p-4"><Skeleton className="h-28" /><Skeleton className="h-48" /></div>;

  const max = Math.max(...data.daily.map((d) => d.amount), 1);
  const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' });

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-extrabold">{t('Earnings')}</h1>
      <Card className="bg-brand-900 p-5 text-white">
        <p className="text-sm font-semibold text-white/70">{t('Today')}</p>
        <p className="mt-1 text-5xl font-extrabold tabular">{rupees(data.today.amount)}</p>
        <p className="mt-1 text-sm text-white/70">{t('{n} jobs paid', { n: data.today.jobs })}</p>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4"><p className="text-xs font-semibold text-muted">{t('Last 7 days')}</p><p className="mt-0.5 text-2xl font-extrabold tabular">{rupees(data.week.amount)}</p><p className="text-xs text-muted">{t('{n} jobs', { n: data.week.jobs })}</p></Card>
        <Card className="p-4"><p className="text-xs font-semibold text-muted">{t('All time')}</p><p className="mt-0.5 text-2xl font-extrabold tabular">{rupees(data.total.amount)}</p><p className="text-xs text-muted">{t('{n} jobs', { n: data.total.jobs })}</p></Card>
      </div>
      <Card className="p-4">
        <div className="flex items-center justify-between"><h2 className="font-bold">{t('This week')}</h2><Stars value={data.rating} size={15} /></div>
        <div className="mt-4 flex h-40 items-end gap-2" role="img" aria-label={t('Daily earnings for the last 7 days')}>
          {data.daily.map((d, i) => (
            <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[10px] font-semibold text-muted tabular">{d.amount ? rupees(d.amount) : ''}</span>
              <div className={i === 6 ? 'w-full rounded-t-lg bg-brand-600' : 'w-full rounded-t-lg bg-brand-200'} style={{ height: `${Math.max(4, (d.amount / max) * 100)}%`, minHeight: 4 }} />
              <span className="text-[11px] font-semibold text-muted">{dayLabel(d.date)}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card className="p-4">
        <h2 className="font-bold">{t('Recent payments')}</h2>
        {data.recent.length === 0 ? <EmptyState icon="wallet" title={t('No payments yet')} text={t('Cash you collect will be listed here.')} /> : (
          <ul className="mt-2 divide-y divide-line">
            {data.recent.map((j) => (
              <li key={j._id} className="flex items-center justify-between py-3">
                <div><p className="font-semibold">{t(j.category)}</p><p className="text-xs text-muted">{new Date(j.completedAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })} · {formatTime(j.completedAt, lang)}</p></div>
                <p className="font-extrabold tabular text-ok">+{rupees(j.finalAmount)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="text-center text-xs text-muted">{t('Payments are in cash, collected directly from customers.')}</p>
    </div>
  );
}
