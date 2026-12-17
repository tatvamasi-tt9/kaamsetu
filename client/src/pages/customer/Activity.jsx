import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Icon, Notice, Segmented, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { categoryById } from '../../lib/constants';
import { formatDate, formatTime, rupees } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useSocket, useSocketEvent } from '../../context/SocketContext';

export const STATUS_META = {
  searching: { label: 'Finding a mistri', tone: 'accent' },
  no_workers: { label: 'No mistri found', tone: 'danger' },
  on_the_way: { label: 'On the way', tone: 'brand' },
  arrived: { label: 'Arrived', tone: 'brand' },
  in_progress: { label: 'Work in progress', tone: 'brand' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled_by_customer: { label: 'Cancelled', tone: 'neutral' },
  cancelled_by_worker: { label: 'Cancelled by mistri', tone: 'danger' },
};
const ACTIVE = ['searching', 'no_workers', 'on_the_way', 'arrived', 'in_progress'];

export default function Activity() {
  const { t, lang } = useI18n();
  const { epoch } = useSocket();
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.get('/jobs/mine');
      setJobs(d.jobs); setHasMore(d.hasMore); setError('');
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load, epoch]);

  useSocketEvent('job:update', ({ job }) => setJobs((cur) => (cur ? cur.map((j) => (j._id === job._id ? { ...j, ...job } : j)) : cur)));

  async function more() {
    setLoadingMore(true);
    try {
      const d = await api.get(`/jobs/mine?before=${encodeURIComponent(jobs[jobs.length - 1].createdAt)}`);
      setJobs((c) => [...c, ...d.jobs]); setHasMore(d.hasMore);
    } catch (e) { setError(e.message); } finally { setLoadingMore(false); }
  }

  const shown = (jobs || []).filter((j) => filter === 'all' || (filter === 'active' ? ACTIVE.includes(j.status) : filter === 'done' ? j.status === 'completed' : j.status.startsWith('cancelled')));

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-extrabold">{t('Your activity')}</h1>
      <Segmented className="mt-4" label={t('Filter')} value={filter} onChange={setFilter} options={[
        { value: 'all', label: t('All') }, { value: 'active', label: t('Active') }, { value: 'done', label: t('Completed') }, { value: 'cancelled', label: t('Cancelled') },
      ]} />
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      {!jobs && !error && <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full" />)}</div>}
      {jobs && shown.length === 0 && (
        <EmptyState icon="receipt" title={t('Nothing here yet')} text={t('Your requests will show up here once you book a mistri.')}
          action={<Link to="/home"><Button icon="plus">{t('Book a mistri')}</Button></Link>} />
      )}
      <ul className="mt-5 space-y-3">
        {shown.map((job) => {
          const meta = STATUS_META[job.status] || { label: job.status, tone: 'neutral' };
          return (
            <li key={job._id}>
              <Link to={`/home/trip/${job._id}`} className="block rounded-2xl focus-visible:outline-offset-4">
                <Card className="p-4 transition-colors hover:border-brand-200">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon name={categoryById(job.category).icon} size={22} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold">{t(job.category)}</p>
                        <Badge tone={meta.tone}>{t(meta.label)}</Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-sm text-muted">{job.description}</p>
                      <div className="mt-2.5 flex items-center justify-between text-sm">
                        <span className="text-muted">{formatDate(job.createdAt, lang)} · {formatTime(job.createdAt, lang)}</span>
                        <span className="font-extrabold tabular">{rupees(job.finalAmount ?? job.budget)}</span>
                      </div>
                      {job.assignedWorker && <p className="mt-1.5 text-xs font-semibold text-ink-2">{job.assignedWorker.name}</p>}
                    </div>
                  </div>
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>
      {hasMore && <Button variant="secondary" className="mt-4 w-full" loading={loadingMore} onClick={more}>{t('Load more')}</Button>}
    </div>
  );
}
