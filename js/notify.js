// Przypomnienia (lokalne powiadomienia, bez serwera) oraz eksport do kalendarza telefonu (.ics).
import { state } from './store.js';
import { today, addDays, fromKey, mins, pad } from './util.js';
import { eventsOn } from './model.js';

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function notifySupport() {
  if (!('Notification' in self)) return isIOS() ? 'ios-install' : 'none';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
}

export async function enableNotifications() {
  if (notifySupport() !== 'ok') return false;
  const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  return p === 'granted';
}

export async function showNotification(title, body, tag) {
  if (!('Notification' in self) || Notification.permission !== 'granted') return;
  const opts = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './' } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return reg.showNotification(title, opts);
  } catch { /* przejdź do zwykłego powiadomienia */ }
  try { new Notification(title, opts); } catch { /* brak wsparcia */ }
}

// Lista przypomnień na najbliższe 2 dni: [czas (ms), tytuł, treść, klucz]
function upcoming() {
  const out = [], t = today();
  const at = (k, hhmm) => { const d = fromKey(k); d.setMinutes(mins(hhmm)); return d.getTime(); };
  state.tasks.forEach(x => {
    if (x.done || x.remind < 0 || !x.date || x.date < addDays(t, -1)) return;
    const when = at(x.date, x.time || '09:00') - x.remind * 60000;
    out.push([when, x.title, x.time ? `Zadanie o ${x.time}` : 'Zadanie na dziś', `t:${x.id}:${x.date}:${x.time}:${x.remind}`]);
  });
  for (let i = -1; i <= 2; i++) {
    const k = addDays(t, i);
    eventsOn(k).forEach(e => {
      if (e.remind < 0) return;
      out.push([at(k, e.start) - e.remind * 60000, e.title, `${k === t ? 'Dziś' : 'Jutro'} ${e.start}–${e.end}${e.loc ? ' · ' + e.loc : ''}`, `e:${e.id}:${k}:${e.start}:${e.remind}`]);
    });
  }
  return out;
}

const FIRED_KEY = 'planner:fired';
function fired() { try { return JSON.parse(localStorage.getItem(FIRED_KEY)) || {}; } catch { return {}; } }

// Sprawdzane co 20 s, gdy aplikacja działa. Wysyła przypomnienia, których czas właśnie minął (do 15 min wstecz).
export function checkReminders() {
  if (!state.settings.notify || notifySupport() !== 'ok' || Notification.permission !== 'granted') return;
  const now = Date.now(), f = fired();
  let changed = false;
  upcoming().forEach(([when, title, body, key]) => {
    if (when <= now && when > now - 15 * 60000 && !f[key]) { f[key] = now; changed = true; showNotification(title, body, key); }
  });
  if (changed) {
    for (const k in f) if (f[k] < now - 3 * 864e5) delete f[k];
    try { localStorage.setItem(FIRED_KEY, JSON.stringify(f)); } catch { /* pomiń */ }
  }
}

export function startReminderLoop() {
  checkReminders();
  setInterval(checkReminders, 20000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkReminders());
}

// ---- Eksport do kalendarza (.ics) ----
const icsDate = (k, hhmm) => k.replace(/-/g, '') + 'T' + (hhmm || '09:00').replace(':', '') + '00';
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
const RR = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY' };

export function buildICS(item, type) {
  const now = new Date(), stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  let start, end, title, desc = '', loc = '', rr = '', remind;
  if (type === 'event') {
    start = icsDate(item.date, item.start); end = icsDate(item.date, item.end); title = item.title; desc = item.desc; loc = item.loc;
    rr = RR[item.repeat] ? `RRULE:${RR[item.repeat]}${item.until ? ';UNTIL=' + item.until.replace(/-/g, '') + 'T235959' : ''}\r\n` : '';
    remind = item.remind;
  } else {
    const s = mins(item.time || '09:00');
    start = icsDate(item.date, item.time || '09:00');
    end = icsDate(item.date, `${pad(Math.min(23, Math.floor((s + 30) / 60)))}:${pad((s + 30) % 60)}`);
    title = item.title; desc = item.notes; remind = item.remind < 0 ? 0 : item.remind;
  }
  const alarm = remind >= 0 ? `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${icsEsc(title)}\r\nTRIGGER:-PT${remind}M\r\nEND:VALARM\r\n` : '';
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Planner//PL\r\nCALSCALE:GREGORIAN\r\nBEGIN:VEVENT\r\nUID:${item.id}@planner\r\nDTSTAMP:${stamp}\r\nDTSTART:${start}\r\nDTEND:${end}\r\n${rr}SUMMARY:${icsEsc(title)}\r\n${desc ? 'DESCRIPTION:' + icsEsc(desc) + '\r\n' : ''}${loc ? 'LOCATION:' + icsEsc(loc) + '\r\n' : ''}${alarm}END:VEVENT\r\nEND:VCALENDAR\r\n`;
}

// Zapis/udostępnienie pliku – na iPhonie przez arkusz udostępniania, gdzie indziej jako pobranie.
export async function saveFile(name, text, mime) {
  const file = new File([text], name, { type: mime });
  if (isIOS() && mime === 'text/calendar') {
    location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(text);
    return;
  }
  if (navigator.canShare?.({ files: [file] }) && isIOS()) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
