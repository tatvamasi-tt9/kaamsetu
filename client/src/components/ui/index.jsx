import { useEffect, useRef } from 'react';
import Icon from './Icon';
import { initials } from '../../lib/format';
import { useI18n } from '../../lib/i18n';

export { default as Icon } from './Icon';

const cx = (...parts) => parts.filter(Boolean).join(' ');
export { cx };

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-900 shadow-sm',
  accent: 'bg-saffron-500 text-ink hover:bg-saffron-400 active:bg-saffron-600 shadow-sm',
  secondary: 'bg-white text-ink border border-line hover:bg-sand',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  ghost: 'text-ink-2 hover:bg-sand',
  danger: 'bg-white text-danger border border-danger/30 hover:bg-danger-50',
  dangerSolid: 'bg-danger text-white hover:bg-[#9a3412]',
};
const SIZES = { sm: 'h-9 px-3 text-sm rounded-lg', md: 'h-11 px-4 text-[15px] rounded-xl', lg: 'h-14 px-6 text-base rounded-2xl' };

export function Button({ variant = 'primary', size = 'md', loading = false, icon, iconRight, className, children, disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx('inline-flex items-center justify-center gap-2 font-semibold transition-colors select-none disabled:opacity-55 disabled:pointer-events-none', VARIANTS[variant], SIZES[size], className)}
      {...rest}
    >
      {loading ? <Spinner size={18} /> : icon ? <Icon name={icon} size={size === 'lg' ? 22 : 18} /> : null}
      {children}
      {!loading && iconRight ? <Icon name={iconRight} size={18} /> : null}
    </button>
  );
}

export function IconButton({ icon, label, className, size = 40, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label}
      className={cx('grid place-items-center rounded-full bg-white text-ink border border-line shadow-sm hover:bg-sand transition-colors disabled:opacity-50', className)}
      style={{ width: size, height: size }} {...rest}>
      <Icon name={icon} size={Math.round(size * 0.46)} />
    </button>
  );
}

export function Spinner({ size = 20, className }) {
  return (
    <svg className={cx('animate-spin', className)} width={size} height={size} viewBox="0 0 24 24" fill="none" role="status" aria-label="Loading">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ className, children, ...rest }) {
  return <div className={cx('bg-white rounded-2xl border border-line shadow-card', className)} {...rest}>{children}</div>;
}

const TONES = {
  neutral: 'bg-sand text-ink-2',
  brand: 'bg-brand-50 text-brand-700',
  accent: 'bg-saffron-100 text-[#8a5a00]',
  ok: 'bg-ok-50 text-ok',
  danger: 'bg-danger-50 text-danger',
};
export function Badge({ tone = 'neutral', className, children, dot }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Avatar({ name, src, size = 48, className }) {
  return (
    <span className={cx('inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 font-bold text-brand-700', className)}
      style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initials(name)}
    </span>
  );
}

export function Stars({ value = 0, size = 14, className }) {
  return (
    <span className={cx('inline-flex items-center gap-1 font-semibold text-ink', className)}>
      <Icon name="star" size={size} fill="#f5a524" strokeWidth={0} />
      <span className="tabular">{Number(value) > 0 ? Number(value).toFixed(1) : 'New'}</span>
    </span>
  );
}

export function Skeleton({ className }) { return <div className={cx('skeleton', className)} aria-hidden="true" />; }

export function EmptyState({ icon = 'list', title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600"><Icon name={icon} size={28} /></div>
      <h2 className="text-lg font-bold">{title}</h2>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', children, className }) {
  const tones = {
    info: 'bg-brand-50 text-brand-700', warn: 'bg-saffron-100 text-[#7a4f00]', error: 'bg-danger-50 text-danger', ok: 'bg-ok-50 text-ok',
  };
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex items-start gap-2 rounded-xl px-3.5 py-3 text-sm font-medium', tones[tone], className)}>
      <Icon name={tone === 'error' || tone === 'warn' ? 'alert' : tone === 'ok' ? 'check' : 'info'} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// Modal: bottom sheet on phones, centred dialog on larger screens.
export function Sheet({ open, onClose, title, children, className, dismissible = true }) {
  const ref = useRef(null);
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const onKey = (e) => { if (e.key === 'Escape' && dismissible) onClose?.(); };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, [open, onClose, dismissible]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center sm:items-center anim-fade">
      <div className="absolute inset-0 bg-ink/50" onClick={dismissible ? onClose : undefined} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={cx('anim-sheet relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-safe shadow-sheet outline-none sm:max-w-md sm:rounded-3xl', className)}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        {title && (
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{title}</h2>
            {dismissible && <button type="button" onClick={onClose} aria-label={t('Close')} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-sand"><Icon name="close" size={18} /></button>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function ConfirmSheet({ open, title, text, confirmLabel, cancelLabel, tone = 'danger', loading, onConfirm, onClose }) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {text && <p className="mb-5 text-[15px] text-ink-2">{text}</p>}
      <div className="grid gap-2">
        <Button variant={tone === 'danger' ? 'dangerSolid' : 'primary'} size="lg" loading={loading} onClick={onConfirm}>{confirmLabel || t('Confirm')}</Button>
        <Button variant="ghost" size="lg" onClick={onClose} disabled={loading}>{cancelLabel || t('Keep it')}</Button>
      </div>
    </Sheet>
  );
}

// Pick a cancellation reason, then confirm.
export function ReasonSheet({ open, title, reasons, loading, confirmLabel, onConfirm, onClose, text }) {
  const { t } = useI18n();
  const [reason, setReason] = useReasonState(open);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {text && <p className="mb-3 text-sm text-muted">{text}</p>}
      <div className="grid gap-2" role="radiogroup" aria-label={title}>
        {reasons.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)}
            className={cx('flex items-center justify-between rounded-xl border px-4 py-3 text-left text-[15px] font-medium transition-colors', reason === r ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-white')}>
            {t(r)}{reason === r && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
      <Button variant="dangerSolid" size="lg" className="mt-4 w-full" loading={loading} onClick={() => onConfirm(reason)}>{confirmLabel}</Button>
      <Button variant="ghost" size="lg" className="mt-1 w-full" onClick={onClose} disabled={loading}>{t('Go back')}</Button>
    </Sheet>
  );
}

import { useState } from 'react';
function useReasonState(open) {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  return [reason, setReason];
}

export function Logo({ className, light = false, size = 36 }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5 font-extrabold tracking-tight', light ? 'text-white' : 'text-ink', className)}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={light ? '#fff' : '#0f6b60'} />
        <path d="M10 42c4-14 12-20 22-20s18 6 22 20" fill="none" stroke={light ? '#0f6b60' : '#fff'} strokeWidth="5" strokeLinecap="round" />
        <path d="M10 46h44" stroke="#f5a524" strokeWidth="5" strokeLinecap="round" />
        <circle cx="32" cy="22" r="4" fill="#f5a524" />
      </svg>
      <span style={{ fontSize: size * 0.58 }}>KaamSetu</span>
    </span>
  );
}

export function Segmented({ options, value, onChange, className, label }) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('inline-flex rounded-xl bg-sand p-1', className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors', value === o.value ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div>
      {label && <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1.5 text-xs font-medium text-danger" role="alert">{error}</p>}
    </div>
  );
}

export const inputClass = 'h-12 w-full rounded-xl border border-line bg-white px-4 text-[15px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15';
