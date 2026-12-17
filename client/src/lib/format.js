export const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

export function timeAgo(date, lang = 'en') {
  const diff = Math.max(0, Date.now() - new Date(date).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return lang === 'hi' ? 'अभी' : 'Just now';
  if (m < 60) return lang === 'hi' ? `${m} मिनट पहले` : `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === 'hi' ? `${h} घंटे पहले` : `${h} hr ago`;
  return formatDate(date, lang);
}

export function formatDate(date, lang = 'en') {
  return new Date(date).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function formatTime(date, lang = 'en') {
  return new Date(date).toLocaleTimeString(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' });
}
export const formatKm = (km) => (km < 0.95 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1)} km`);
export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
export const mmss = (secs) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
