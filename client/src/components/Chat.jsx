import { useEffect, useRef, useState } from 'react';
import { Sheet, Icon, cx } from './ui';
import { useSocket } from '../context/SocketContext';
import { useI18n } from '../lib/i18n';
import { useToast } from '../context/ToastContext';
import { formatTime } from '../lib/format';

// In-app chat between customer and assigned worker (live via Socket.IO).
export default function ChatSheet({ open, onClose, jobId, messages, me, otherName, quickReplies = [], disabled }) {
  const { socket } = useSocket();
  const { t, lang } = useI18n();
  const toast = useToast();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: 'end' }); }, [open, messages.length]);

  function send(body) {
    const value = (body ?? text).trim();
    if (!value || sending || !socket) return;
    setSending(true);
    socket.emit('chat:send', { jobId, text: value }, (res) => {
      setSending(false);
      if (!res?.ok) { toast.error(res?.message || t('Could not send message')); return; }
      if (body == null) setText('');
    });
  }

  return (
    <Sheet open={open} onClose={onClose} title={t('Chat with {name}', { name: otherName })} className="flex h-[80dvh] flex-col sm:h-[600px]">
      <div className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1 py-1" aria-live="polite">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-muted">{t('No messages yet. Say hello 👋')}</p>}
        {messages.map((m) => (
          <div key={m._id} className={cx('flex', m.from === me ? 'justify-end' : 'justify-start')}>
            <div className={cx('max-w-[80%] rounded-2xl px-3.5 py-2 text-[15px]', m.from === me ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-sand text-ink')}>
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              <p className={cx('mt-0.5 text-right text-[10px]', m.from === me ? 'text-white/70' : 'text-muted')}>{formatTime(m.at, lang)}</p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {quickReplies.length > 0 && !disabled && (
        <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1">
          {quickReplies.map((q) => (
            <button key={q} type="button" onClick={() => send(t(q))} className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink-2 hover:bg-sand">{t(q)}</button>
          ))}
        </div>
      )}
      {disabled ? <p className="mt-3 rounded-xl bg-sand p-3 text-center text-sm text-muted">{t('Chat is closed for this job.')}</p> : (
        <form className="mt-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={t('Type a message')} aria-label={t('Type a message')}
            className="h-12 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-[15px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15" />
          <button type="submit" disabled={!text.trim() || sending} aria-label={t('Send')} className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-50"><Icon name="send" size={20} /></button>
        </form>
      )}
    </Sheet>
  );
}
