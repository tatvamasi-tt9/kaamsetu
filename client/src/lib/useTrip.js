import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useSocket, useSocketEvent } from '../context/SocketContext';

// Loads one job and keeps it live over Socket.IO (status, worker position, chat).
export default function useTrip(jobId, { onNotice } = {}) {
  const { epoch } = useSocket();
  const [job, setJob] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);
  const chatOpen = useRef(false);
  const noticeRef = useRef(onNotice);
  const jobRef = useRef(null);
  useEffect(() => { noticeRef.current = onNotice; });
  useEffect(() => { jobRef.current = job; }, [job]);

  const load = useCallback(async () => {
    try {
      const { job: fresh } = await api.get(`/jobs/${jobId}`);
      setJob(fresh);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  // Initial load, and a re-sync after every socket (re)connect so nothing is missed offline.
  useEffect(() => { load(); }, [load, epoch]);

  useSocketEvent('job:update', ({ job: next, notice }) => {
    if (next._id !== jobId) return;
    noticeRef.current?.(next, jobRef.current, notice);
    jobRef.current = next;
    setJob(next);
    if (next.status !== 'on_the_way') setLive(null);
  });
  useSocketEvent('job:location', (loc) => { if (loc.jobId === jobId) setLive(loc); });
  useSocketEvent('chat:message', ({ jobId: id, message }) => {
    if (id !== jobId) return;
    setJob((prev) => (prev && !prev.messages.some((m) => m._id === message._id) ? { ...prev, messages: [...prev.messages, message] } : prev));
    if (message.from !== 'customer' && !chatOpen.current) setUnread((n) => n + 1);
  });

  const setChatOpen = useCallback((open) => { chatOpen.current = open; if (open) setUnread(0); }, []);
  return { job, setJob, live, error, loading, reload: load, unread, setChatOpen };
}
