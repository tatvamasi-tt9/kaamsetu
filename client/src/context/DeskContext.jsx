import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { beep, vibrate } from '../lib/alerts';
import { getPosition } from '../lib/geo';
import { useI18n } from '../lib/i18n';
import { useSocket, useSocketEvent } from './SocketContext';
import { useToast } from './ToastContext';

// Everything the worker app needs in one place: availability, live offers, the active job
// and GPS reporting. Mounted once by WorkerLayout so offers appear on every tab.
const DeskContext = createContext(null);
const REPORT_MS = { travelling: 4000, idle: 20000 };

export function DeskProvider({ children }) {
  const { socket, epoch, status } = useSocket();
  const { t } = useI18n();
  const toast = useToast();
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(false);
  const [offers, setOffers] = useState([]);
  const [activeJob, setActiveJobState] = useState(null);
  const [position, setPosition] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [unread, setUnread] = useState(0);
  const [toggling, setToggling] = useState(false);
  const chatOpen = useRef(false);
  const activeRef = useRef(null);
  const lastSent = useRef(0);

  const setActiveJob = useCallback((job) => { activeRef.current = job; setActiveJobState(job); }, []);

  const sync = useCallback(async () => {
    try {
      const d = await api.get('/workers/desk');
      setOnline(d.isAvailable);
      setActiveJob(d.activeJob);
      setOffers(d.offers.filter((o) => new Date(o.expiresAt) > Date.now()));
      setPosition((p) => p || d.location);
      if (d.subscription) setSubscription(d.subscription);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setReady(true);
    }
  }, [setActiveJob, toast]);

  // Re-sync on first load and after every reconnect.
  useEffect(() => { sync(); }, [sync, epoch]);

  useSocketEvent('worker:state', ({ isAvailable }) => setOnline(isAvailable));
  useSocketEvent('offer:new', ({ offer }) => {
    setOffers((cur) => [offer, ...cur.filter((o) => o._id !== offer._id)]);
    beep(); vibrate();
  });
  useSocketEvent('offer:closed', ({ jobId, reason }) => {
    setOffers((cur) => {
      if (reason === 'taken' && cur.some((o) => o._id === jobId)) toast.info(t('That job was taken by another mistri'));
      if (reason === 'cancelled' && cur.some((o) => o._id === jobId)) toast.info(t('The customer cancelled that request'));
      return cur.filter((o) => o._id !== jobId);
    });
  });
  useSocketEvent('job:update', ({ job }) => {
    const current = activeRef.current;
    if (current && current._id === job._id) {
      if (job.status === 'cancelled_by_customer') {
        toast.warn(t('The customer cancelled this job')); vibrate([300]);
        setActiveJob(null);
      } else if (job.status === 'cancelled_by_worker') {
        setActiveJob(null);
      } else if (job.status === 'completed' && job.paymentStatus === 'paid') {
        setActiveJob(null);
      } else {
        setActiveJob({ ...job, messages: job.messages?.length ? job.messages : current.messages });
      }
    } else if (['on_the_way', 'arrived', 'in_progress', 'completed'].includes(job.status) && job.paymentStatus !== 'paid') {
      setActiveJob(job);
    }
  });
  useSocketEvent('chat:message', ({ jobId, message }) => {
    const current = activeRef.current;
    if (!current || current._id !== jobId) return;
    if (!current.messages.some((m) => m._id === message._id)) setActiveJob({ ...current, messages: [...current.messages, message] });
    if (message.from !== 'worker' && !chatOpen.current) setUnread((n) => n + 1);
  });

  // Expire offers locally the moment their timer runs out.
  useEffect(() => {
    if (!offers.length) return undefined;
    const id = setInterval(() => setOffers((cur) => { const next = cur.filter((o) => new Date(o.expiresAt) > Date.now()); return next.length === cur.length ? cur : next; }), 500);
    return () => clearInterval(id);
  }, [offers.length]);

  // GPS: watch while online or on a job, stream over the socket.
  const jobStatus = activeJob?.status;
  useEffect(() => {
    if (!online && !activeJob) return undefined;
    if (!navigator.geolocation) return undefined;
    const travelling = jobStatus === 'on_the_way' || jobStatus === 'arrived';
    const gap = travelling ? REPORT_MS.travelling : REPORT_MS.idle;
    const id = navigator.geolocation.watchPosition((p) => {
      const pos = { latitude: p.coords.latitude, longitude: p.coords.longitude, heading: p.coords.heading };
      setPosition(pos);
      const now = Date.now();
      if (socket?.connected && now - lastSent.current >= gap) {
        lastSent.current = now;
        socket.emit('worker:location', pos);
      }
    }, () => {}, { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [online, activeJob, jobStatus, socket]);

  const goOnline = useCallback(async (next) => {
    setToggling(true);
    try {
      if (next) {
        const p = await getPosition().catch(() => { throw new Error(t('Turn on location to go online. Customers are matched by distance.')); });
        setPosition(p);
        await new Promise((resolve) => { if (socket?.connected) socket.emit('worker:location', p, resolve); else resolve(); });
      }
      const d = await api.patch('/workers/availability', { isAvailable: next });
      setOnline(d.isAvailable);
      if (!next) setOffers([]);
    } catch (e) { toast.error(e.message); } finally { setToggling(false); }
  }, [socket, t, toast]);

  const act = useCallback(async (fn) => {
    try { return await fn(); } catch (e) { toast.error(e.message); throw e; }
  }, [toast]);

  const accept = useCallback((id) => act(async () => {
    const d = await api.post(`/workers/offers/${id}/accept`);
    setOffers([]); setActiveJob(d.job); setUnread(0);
    return d.job;
  }).catch(() => setOffers((c) => c.filter((o) => o._id !== id))), [act, setActiveJob]);
  const decline = useCallback(async (id) => {
    setOffers((c) => c.filter((o) => o._id !== id));
    try { await api.post(`/workers/offers/${id}/decline`); } catch { /* the offer is gone either way */ }
  }, []);
  const advance = useCallback((id, otp) => act(async () => { const d = await api.patch(`/workers/jobs/${id}/advance`, otp ? { otp } : {}); setActiveJob(d.job); return d.job; }), [act, setActiveJob]);
  const collectCash = useCallback((id) => act(async () => {
    const d = await api.patch(`/workers/jobs/${id}/collect-cash`);
    toast.ok(t('Cash recorded. Great work!'));
    setActiveJob(null);
    return d.job;
  }), [act, setActiveJob, toast, t]);
  const cancelJob = useCallback((id, reason) => act(async () => { await api.patch(`/workers/jobs/${id}/cancel`, { reason }); setActiveJob(null); }), [act, setActiveJob]);
  const setChatOpen = useCallback((open) => { chatOpen.current = open; if (open) setUnread(0); }, []);

  const value = useMemo(() => ({
    ready, online, toggling, goOnline, offers, activeJob, position, subscription, setSubscription, accept, decline, advance, collectCash, cancelJob,
    unread, setChatOpen, connection: status,
  }), [ready, online, toggling, goOnline, offers, activeJob, position, subscription, accept, decline, advance, collectCash, cancelJob, unread, setChatOpen, status]);

  return <DeskContext.Provider value={value}>{children}</DeskContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDesk() {
  const ctx = useContext(DeskContext);
  if (!ctx) throw new Error('useDesk must be used inside DeskProvider');
  return ctx;
}
