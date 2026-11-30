// Narzędzia: daty, formatowanie, ikony, escape HTML.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---- Daty (zawsze czas lokalny, format YYYY-MM-DD) ----
export const pad = n => String(n).padStart(2, '0');
export const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => toKey(new Date());
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
export const diffDays = (a, b) => Math.round((fromKey(a) - fromKey(b)) / 864e5); // a - b
export const weekday = k => fromKey(k).getDay(); // 0 = niedziela
export const mondayOf = k => addDays(k, -((weekday(k) + 6) % 7));
export const fmt = (k, o) => new Intl.DateTimeFormat('pl-PL', o).format(typeof k === 'string' ? fromKey(k) : k);
export const WD = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'];
export const WD_LONG = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];

export const mins = h => h ? (+h.slice(0, 2)) * 60 + (+h.slice(3, 5)) : 0;
export const hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(((m % 60) + 60) % 60)}`;
export const nowMins = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };

export function dayLabel(k) {
  const d = diffDays(k, today());
  if (d === 0) return 'Dzisiaj';
  if (d === 1) return 'Jutro';
  if (d === -1) return 'Wczoraj';
  return fmt(k, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, dd = n % 100;
  return d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
}

// ---- Słowniki ----
export const CATS = {
  praca: ['Praca', '#3b82f6'], nauka: ['Nauka', '#8b5cf6'], zdrowie: ['Zdrowie', '#10b981'], sport: ['Sport', '#f97316'],
  dom: ['Dom', '#ca8a04'], finanse: ['Finanse', '#0d9488'], prywatne: ['Życie prywatne', '#ec4899'], inne: ['Inne', '#94a3b8']
};
export const cat = c => CATS[c] || CATS.inne;
export const PRI = { 3: ['Wysoki', '#e5533d'], 2: ['Średni', '#f59e0b'], 1: ['Niski', '#3b82f6'] };
export const REMIND = [[-1, 'Bez przypomnienia'], [0, 'W momencie'], [10, '10 min wcześniej'], [30, '30 min wcześniej'], [60, '1 godz. wcześniej'], [1440, 'Dzień wcześniej']];
export const REPEAT = [['none', 'Nie powtarzaj'], ['daily', 'Codziennie'], ['weekdays', 'Pn–pt'], ['weekly', 'Co tydzień'], ['monthly', 'Co miesiąc']];
export const HABIT_FREQ = [['daily', 'Codziennie'], ['weekdays', 'Pn–pt'], ['x3', '3× w tygodniu'], ['x4', '4× w tygodniu'], ['x5', '5× w tygodniu'], ['x1', 'Raz w tygodniu']];
export const COLORS = ['#e5533d', '#f97316', '#ca8a04', '#10b981', '#0ea5e9', '#3b82f6', '#8b5cf6', '#ec4899'];

// ---- Ikony (SVG, styl liniowy) ----
const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  list: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 12 3 3 5-6"/>',
  cal: '<rect x="3" y="4.5" width="18" height="17" rx="3.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  stats: '<path d="M3 3v18h18"/><path d="M7.5 15v2M11.5 10v7M15.5 13v4M19.5 6v11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  cl: '<path d="m15 18-6-6 6-6"/>', cr: '<path d="m9 18 6-6-6-6"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
  coffee: '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4"/>',
  rep: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  flame: '<path d="M12 22c4 0 7-2.8 7-7 0-4-3-6-4-9-1 2-2 3-3.5 3.5C11 7 11 4 9 2c0 4-4 6.5-4 11.5C5 18.5 8 22 12 22z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  dumb: '<path d="M6 6v12M18 6v12M3 9v6M21 9v6M6 12h12"/>',
  lang: '<path d="M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 3-3 7-6 8M13 21l4-10 4 10M14.5 17.5h5"/>',
  drop: '<path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5z"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l7-7"/>',
  rise: '<path d="M12 2v6M8.5 5.5 12 2l3.5 3.5M4 18h16M2 22h20M6.5 14.5a6 6 0 0 1 11 0"/>',
  note: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  block: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', up: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7M16 14h.01"/>',
  bed: '<path d="M2 18V6M2 14h20v4M22 14v-3a3 3 0 0 0-3-3h-8v6M6 11h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  install: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M12 7v7M9 11l3 3 3-3"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'
};
export const HABIT_ICONS = ['book', 'dumb', 'lang', 'drop', 'leaf', 'rise', 'heart', 'music', 'pen', 'wallet', 'bed', 'target'];
export const ic = (n, s = 22, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.target}</svg>`;
