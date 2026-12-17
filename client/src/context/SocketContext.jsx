import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE } from '../lib/api';
import { useAuth } from './AuthContext';

// One shared Socket.IO connection for the signed-in user. `epoch` increases on every
// (re)connect so screens can re-sync their state after a dropped connection.
const SocketContext = createContext({ socket: null, status: 'offline', epoch: 0 });

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const profileCompleted = Boolean(user?.profileCompleted);
  const [socket, setSocket] = useState(null);
  const [status, setStatus] = useState('offline'); // connected | reconnecting | offline
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    if (!userId) { setSocket(null); setStatus('offline'); return undefined; }
    const s = io(API_BASE, { withCredentials: true, reconnectionDelayMax: 5000 });
    const onConnect = () => { setStatus('connected'); setEpoch((e) => e + 1); };
    const onDown = () => setStatus('reconnecting');
    s.on('connect', onConnect);
    s.on('disconnect', onDown);
    s.on('connect_error', onDown);
    setSocket(s);
    return () => {
      s.off('connect', onConnect); s.off('disconnect', onDown); s.off('connect_error', onDown);
      s.disconnect();
      setSocket(null);
    };
  }, [userId, profileCompleted]);

  const value = useMemo(() => ({ socket, status, epoch }), [socket, status, epoch]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => useContext(SocketContext);

// Subscribe to a socket event for the lifetime of the component, always using the latest handler.
// eslint-disable-next-line react-refresh/only-export-components
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => {
    if (!socket) return undefined;
    const listener = (...args) => ref.current?.(...args);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event]);
}
