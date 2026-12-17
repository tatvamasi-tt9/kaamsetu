import { NavLink, Link } from 'react-router-dom';
import { Icon, Logo, cx } from './ui';
import { useI18n } from '../lib/i18n';
import { useSocket } from '../context/SocketContext';

export function LanguageToggle({ className, light }) {
  const { lang, setLang } = useI18n();
  return (
    <button type="button" onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} aria-label="Change language / भाषा बदलें"
      className={cx('inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors',
        light ? 'border-white/30 text-white hover:bg-white/10' : 'border-line bg-white text-ink hover:bg-sand', className)}>
      <Icon name="globe" size={16} />{lang === 'hi' ? 'English' : 'हिन्दी'}
    </button>
  );
}

export function ConnectionBanner() {
  const { status } = useSocket();
  const { t } = useI18n();
  if (status !== 'reconnecting') return null;
  return (
    <div role="status" className="z-[1500] flex items-center justify-center gap-2 bg-saffron-500 px-3 py-1.5 text-center text-xs font-bold text-ink">
      <Icon name="wifiOff" size={14} />{t('Reconnecting… live updates are paused')}
    </div>
  );
}

// Top bar + (desktop) nav + (mobile) bottom tabs shared by the customer and worker apps.
export default function AppShell({ tabs, home, right, children }) {
  const { t } = useI18n();
  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="z-[1400] flex h-14 shrink-0 items-center gap-4 border-b border-line bg-white px-4">
        <Link to={home} aria-label="KaamSetu"><Logo size={30} /></Link>
        <nav className="ml-6 hidden gap-1 md:flex" aria-label="Main">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end}
              className={({ isActive }) => cx('rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors', isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-2 hover:bg-sand')}>
              {t(tab.label)}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">{right}</div>
      </header>
      <ConnectionBanner />
      <main className="relative min-h-0 flex-1 overflow-y-auto">{children}</main>
      <nav className="z-[1400] grid shrink-0 border-t border-line bg-white pb-safe md:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }} aria-label="Main">
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end}
            className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition-colors', isActive ? 'text-brand-600' : 'text-muted')}>
            <Icon name={tab.icon} size={22} />{t(tab.label)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
