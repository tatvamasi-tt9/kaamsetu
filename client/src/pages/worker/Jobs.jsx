import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState, Icon, Notice, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { categoryById } from '../../lib/constants';
import { formatDate, formatTime, rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { STATUS_META } from '../customer/Activity';

export default function WorkerJobs() {
  const { t, lang } = useI18n();
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api.get('/workers/jobs'); setJobs(d.jobs); setHasMore(d.hasMore); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function more() {
    setLoadingMore(true);
    try { const d = await api.get(`/workers/jobs?before=${encodeURIComponent(jobs[jobs.length - 1].createdAt)}`); setJobs((c) => [...c, ...d.jobs]); setHasMore(d.hasMore); } catch (e) { setError(e.message); } finally { setLoadingMore(false); }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-extrabold">{t('Your jobs')}</h1>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      {!jobs && !error && <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}</div>}
      {jobs?.length === 0 && <EmptyState icon="list" title={t('No jobs yet')} text={t('Go online from the Home tab. Jobs you accept will be listed here.')} />}
      <ul className="mt-5 space-y-3">
        {jobs?.map((job) => {
          const meta = STATUS_META[job.status] || { label: job.status, tone: 'neutral' };
          return (
            <li key={job._id}>
              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon name={categoryById(job.category).icon} size={22} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2"><p className="font-bold">{t(job.category)}</p><Badge tone={meta.tone}>{t(meta.label)}</Badge></div>
                    <p className="mt-0.5 line-clamp-1 text-sm text-muted">{job.description}</p>
                    {job.location?.address && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{job.location.address}</p>}
                    <div className="mt-2.5 flex items-center justify-between text-sm">
                      <span className="text-muted">{formatDate(job.createdAt, lang)} · {formatTime(job.createdAt, lang)}</span>
                      <span className="font-extrabold tabular">{rupees(job.finalAmount ?? job.budget)}</span>
                    </div>
                    {job.rating?.score && <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-ink-2"><Icon name="star" size={13} fill="#f5a524" strokeWidth={0} />{job.rating.score}{job.rating.comment ? ` · ${job.rating.comment}` : ''}</p>}
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      {hasMore && <Button variant="secondary" className="mt-4 w-full" loading={loadingMore} onClick={more}>{t('Load more')}</Button>}
    </div>
  );
}
