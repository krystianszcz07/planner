// Przechowywanie danych: IndexedDB (z zapasowym localStorage), zapis automatyczny, kopia zapasowa.
import { uid, today } from './util.js';

const DB_NAME = 'planner-db', STORE = 'kv', KEYS = ['tasks', 'events', 'habits', 'plans', 'settings'];
export const SCHEMA = 1;

export const DEFAULT_SETTINGS = { name: '', theme: 'auto', notify: false, onboarded: false, lastBackup: null };

export const state = { tasks: [], events: [], habits: [], plans: {}, settings: { ...DEFAULT_SETTINGS } };

let db = null;
const dirty = new Set();
let timer = null;
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('planner-sync') : null;
const listeners = new Set();
export const onExternalChange = fn => listeners.add(fn);

function openDB() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in self)) return rej(new Error('Brak IndexedDB'));
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const idbGet = key => new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbPutAll = entries => new Promise((res, rej) => {
  const tx = db.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE);
  entries.forEach(([k, v]) => st.put(v, k));
  tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
});

async function readAll() {
  const out = {};
  if (db) { for (const k of KEYS) out[k] = await idbGet(k); }
  else { for (const k of KEYS) { try { out[k] = JSON.parse(localStorage.getItem('planner:' + k)); } catch { out[k] = null; } } }
  return out;
}

function apply(raw) {
  const s = sanitize(raw);
  Object.assign(state, s);
}

export async function load() {
  try { db = await openDB(); } catch (e) { console.warn('IndexedDB niedostępne, używam localStorage', e); db = null; }
  apply(await readAll());
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch { /* opcjonalne */ }
  channel && (channel.onmessage = async () => { apply(await readAll()); listeners.forEach(f => f()); });
}

// Zaznacz zmianę – zapis nastąpi automatycznie po chwili (i natychmiast przy zamknięciu/ukryciu aplikacji).
export function save(...keys) {
  (keys.length ? keys : KEYS).forEach(k => dirty.add(k));
  clearTimeout(timer);
  timer = setTimeout(flush, 250);
}

export async function flush() {
  clearTimeout(timer);
  if (!dirty.size) return;
  const entries = [...dirty].map(k => [k, JSON.parse(JSON.stringify(state[k]))]);
  dirty.clear();
  try {
    if (db) await idbPutAll(entries);
    else entries.forEach(([k, v]) => localStorage.setItem('planner:' + k, JSON.stringify(v)));
    channel?.postMessage('changed');
  } catch (e) {
    console.error('Błąd zapisu', e);
    entries.forEach(([k]) => dirty.add(k));
    document.dispatchEvent(new CustomEvent('save-error'));
  }
}

addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
addEventListener('pagehide', flush);

// ---- Walidacja danych (także przy imporcie) ----
const str = (v, max = 500) => typeof v === 'string' ? v.slice(0, max) : '';
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const time = v => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : '';
const num = (v, def, min, max) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(max, Math.max(min, +v)) : def;
const oneOf = (v, list, def) => list.includes(v) ? v : def;
const CATS = ['praca', 'nauka', 'zdrowie', 'sport', 'dom', 'finanse', 'prywatne', 'inne'];
const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : '#e5533d';
const arr = v => Array.isArray(v) ? v : [];

export function sanitize(raw = {}) {
  raw = raw || {};
  const tasks = arr(raw.tasks).filter(t => t && typeof t === 'object').map(t => ({
    id: str(t.id, 40) || uid(), title: str(t.title, 300) || 'Bez nazwy', notes: str(t.notes, 5000), date: date(t.date), time: time(t.time),
    priority: num(t.priority, 2, 1, 3), cat: oneOf(t.cat, CATS, 'inne'), star: !!t.star, done: !!t.done, doneAt: date(t.doneAt),
    remind: num(t.remind, -1, -1, 10080), created: str(t.created, 30) || new Date().toISOString()
  }));
  const events = arr(raw.events).filter(e => e && typeof e === 'object').map(e => ({
    id: str(e.id, 40) || uid(), title: str(e.title, 300) || 'Wydarzenie', date: date(e.date) || today(), start: time(e.start) || '09:00', end: time(e.end) || '10:00',
    cat: oneOf(e.cat, CATS, 'inne'), loc: str(e.loc, 300), desc: str(e.desc, 5000), repeat: oneOf(e.repeat, ['none', 'daily', 'weekdays', 'weekly', 'monthly'], 'none'),
    until: date(e.until), remind: num(e.remind, -1, -1, 10080)
  }));
  const habits = arr(raw.habits).filter(h => h && typeof h === 'object').map(h => {
    const log = {};
    if (h.log && typeof h.log === 'object') for (const k of Object.keys(h.log)) if (date(k) && h.log[k]) log[k] = true;
    return { id: str(h.id, 40) || uid(), name: str(h.name, 120) || 'Nawyk', goal: str(h.goal, 120), freq: oneOf(h.freq, ['daily', 'weekdays', 'x1', 'x3', 'x4', 'x5'], 'daily'),
      color: color(h.color), icon: str(h.icon, 20) || 'target', log, created: date(h.created) || today(), order: num(h.order, 0, 0, 1e6) };
  });
  const plans = {};
  if (raw.plans && typeof raw.plans === 'object') for (const k of Object.keys(raw.plans)) {
    const p = raw.plans[k]; if (!date(k) || !p) continue;
    plans[k] = { start: time(p.start) || '08:00', items: arr(p.items).filter(i => i && typeof i === 'object').map(i => ({
      id: str(i.id, 40) || uid(), title: str(i.title, 300) || 'Blok', min: num(i.min, 30, 5, 720), kind: oneOf(i.kind, ['task', 'break', 'event'], 'task'),
      cat: oneOf(i.cat, CATS, 'inne'), done: !!i.done, taskId: str(i.taskId, 40) })) };
  }
  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = { ...DEFAULT_SETTINGS, name: str(s.name, 60), theme: oneOf(s.theme, ['auto', 'light', 'dark'], 'auto'), notify: !!s.notify, onboarded: !!s.onboarded, lastBackup: str(s.lastBackup, 30) || null };
  return { tasks, events, habits, plans, settings };
}

// ---- Kopia zapasowa ----
export function exportData() {
  return JSON.stringify({ app: 'planner', schema: SCHEMA, exportedAt: new Date().toISOString(), data: { tasks: state.tasks, events: state.events, habits: state.habits, plans: state.plans, settings: state.settings } }, null, 1);
}

export function importData(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('To nie jest poprawny plik kopii zapasowej (błędny JSON).'); }
  if (!obj || obj.app !== 'planner' || !obj.data) throw new Error('Ten plik nie pochodzi z aplikacji Planner.');
  const clean = sanitize(obj.data);
  clean.settings.onboarded = true;
  Object.assign(state, clean);
  save();
  return { tasks: clean.tasks.length, events: clean.events.length, habits: clean.habits.length };
}

export function resetAll() {
  Object.assign(state, sanitize({}));
  save();
}
