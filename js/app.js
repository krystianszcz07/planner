// Planner – główny moduł: stan widoku, renderowanie, obsługa zdarzeń.
import { state, load, save, flush, exportData, importData, resetAll, onExternalChange } from './store.js';
import { ic, uid, today, addDays, toKey, fromKey, hm, mins, dayLabel } from './util.js';
import { toggleTask, toggleHabit, getPlan, addTasksToPlan } from './model.js';
import { renderToday } from './views/today.js';
import { renderTasks } from './views/tasks.js';
import { renderCalendar, PH, H0 } from './views/calendar.js';
import { renderHabits } from './views/habits.js';
import { renderStats } from './views/stats.js';
import { renderPlan } from './views/plan.js';
import { renderSettings } from './views/settings.js';
import * as F from './forms.js';
import { speechSupported, listen, parseSpeech } from './voice.js';
import { enableNotifications, showNotification, startReminderLoop, buildICS, saveFile } from './notify.js';

const VERSION = '1.1.0';
const $ = s => document.querySelector(s);
const app = $('#app'), scr = $('#scr'), sheet = $('#sheet');

// ---- Stan widoku (nie dane) ----
const S = { tab: 'today', tv: 'dzis', pf: 0, cf: '', q: '', cv: 'mies', cd: today(), cm: today().slice(0, 8) + '01', pd: today(), st: 'w' };
try { const saved = JSON.parse(localStorage.getItem('planner:ui') || '{}'); if (['today', 'tasks', 'cal', 'habits', 'stats'].includes(saved.tab)) S.tab = saved.tab; if (saved.cv) S.cv = saved.cv; } catch { /* pomiń */ }
const rememberUI = () => { try { localStorage.setItem('planner:ui', JSON.stringify({ tab: S.tab, cv: S.cv })); } catch { /* pomiń */ } };
const ctx = { canInstall: false, version: VERSION };
let installEvt = null;

// ---- Motyw ----
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = state.settings.theme, dark = t === 'dark' || (t === 'auto' && mq.matches);
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  document.documentElement.dataset.dark = dark ? '1' : '0';
  $('meta[name=theme-color]').setAttribute('content', dark ? '#0f0f11' : '#f8f7f4');
}
mq.addEventListener?.('change', () => { applyTheme(); render(true); });

// ---- Renderowanie ----
const NAV = [['today', 'Dzisiaj', 'sun'], ['tasks', 'Zadania', 'list'], ['cal', 'Kalendarz', 'cal'], ['habits', 'Nawyki', 'target'], ['stats', 'Statystyki', 'stats']];
const VIEWS = { today: renderToday, tasks: renderTasks, cal: renderCalendar, habits: renderHabits, stats: renderStats, plan: renderPlan, settings: renderSettings };
let lastDay = today();

function render(keep) {
  const top = scr.scrollTop, chipsX = $('#vchips')?.scrollLeft;
  const focused = document.activeElement?.id;
  try {
    scr.innerHTML = `<div class="inner">${VIEWS[S.tab](S, ctx)}</div>`;
  } catch (e) {
    console.error(e);
    scr.innerHTML = `<div class="inner"><div class="empty"><b>Coś poszło nie tak</b>${String(e.message || e)}</div></div>`;
  }
  $('#nav').innerHTML = NAV.map(([k, l, i]) => `<button class="${S.tab === k || (k === 'today' && (S.tab === 'plan' || S.tab === 'settings')) ? 'on' : ''}" data-a="tab" data-v="${k}" aria-label="${l}">${ic(i, 24)}<span>${l}</span></button>`).join('');
  if (chipsX && $('#vchips')) $('#vchips').scrollLeft = chipsX;
  if (focused === 'q' && $('#q')) { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  if (keep) scr.scrollTop = top;
  else {
    scr.scrollTop = 0;
    if (S.tab === 'cal' && S.cv !== 'mies') {
      const g = scr.querySelector('.tg'), ph = PH[S.cv];
      const h = S.cv === 'dzien' && S.cd === today() ? Math.max(0, new Date().getHours() - 1.5) : 7.5;
      if (g) scr.scrollTop = g.offsetTop + (h - H0) * ph - 30;
    }
  }
  rememberUI();
}

// ---- Komunikaty ----
let undoFn = null, toastT;
function toast(msg, undo) {
  $('#tmsg').textContent = msg; undoFn = undo || null;
  $('#tundo').hidden = !undo;
  const t = $('#toast'); t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 4500 : 2600);
}
document.addEventListener('save-error', () => toast('Nie udało się zapisać danych. Sprawdź wolne miejsce w telefonie.'));

// ---- Arkusz (formularze) ----
let cur = null; // { kind, item, onConfirm }
function openSheet(kind, item = null, extra = {}) {
  cur = { kind, item, ...extra };
  const d = { date: extra.date };
  const html = {
    pick: () => F.pickForm(),
    task: () => F.taskForm(item, { draft: extra.draft, date: d.date ?? (S.tab === 'tasks' && S.tv === 'jutro' ? addDays(today(), 1) : S.tab === 'tasks' && ['all', 'bez'].includes(S.tv) ? '' : S.tab === 'cal' ? S.cd : S.tab === 'plan' ? S.pd : today()) }),
    event: () => F.eventForm(item, { draft: extra.draft, date: d.date ?? (S.tab === 'cal' ? S.cd : today()), start: extra.start, end: extra.end }),
    habit: () => F.habitForm(item, extra.draft),
    voice: () => F.voiceForm(V),
    hdetail: () => F.habitDetailSheet(item),
    block: () => F.blockForm(item, dayLabel(S.pd).toLowerCase()),
    confirm: () => F.confirmForm(extra.title, extra.text, extra.ok),
    onboard: () => F.onboardingForm()
  }[kind]();
  const wasOpen = app.classList.contains('open');
  sheet.innerHTML = html;
  sheet.scrollTop = 0;
  app.classList.add('open');
  sheet.setAttribute('aria-hidden', 'false');
  if (!wasOpen) history.pushState({ sheet: 1 }, '');
  if (['task', 'event', 'habit', 'block'].includes(kind) && !item) setTimeout(() => $('#f_title')?.focus({ preventScroll: true }), 340);
}
function closeSheet(fromPop) {
  if (!app.classList.contains('open')) return;
  if (cur?.kind === 'onboard' && !state.settings.onboarded) return;
  stopListening();
  app.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); cur = null;
  document.activeElement?.blur?.();
  if (!fromPop && history.state?.sheet) history.back();
}
addEventListener('popstate', () => closeSheet(true));

const og = g => sheet.querySelector(`[data-g="${g}"] .on`)?.dataset.v;
const val = id => (sheet.querySelector('#' + id)?.value ?? '').trim();
function need(id) { const el = sheet.querySelector('#' + id); if (!el.value.trim()) { el.classList.add('err'); el.focus(); return false; } return true; }

function saveSheet() {
  const { kind, item } = cur;
  if (!need('f_title')) return;
  const title = val('f_title');
  if (kind === 'task') {
    const t = item || { id: uid(), done: false, doneAt: '', created: new Date().toISOString() };
    Object.assign(t, { title, notes: val('f_notes'), date: val('f_date'), time: val('f_time'), priority: +og('pri') || 2, cat: og('cat') || 'inne', star: og('star') === '1', remind: +val('f_remind') });
    if (t.remind >= 0 && !t.date) t.date = today();
    if (!item) state.tasks.push(t);
    // aktualizacja nazwy w planach
    Object.values(state.plans).forEach(p => p.items.forEach(i => { if (i.taskId === t.id) { i.title = t.title; i.cat = t.cat; } }));
    save('tasks', 'plans');
    if (t.remind >= 0) maybeAskNotify();
  } else if (kind === 'event') {
    const e = item || { id: uid() };
    let start = val('f_start') || '09:00', end = val('f_end') || hm(mins(start) + 60);
    if (mins(end) <= mins(start)) end = hm(Math.min(mins(start) + 60, 23 * 60 + 59));
    Object.assign(e, { title, date: val('f_date') || today(), start, end, cat: og('cat') || 'inne', loc: val('f_loc'), desc: val('f_desc'), repeat: val('f_repeat') || 'none', until: val('f_repeat') === 'none' ? '' : val('f_until'), remind: +val('f_remind') });
    if (!item) state.events.push(e);
    save('events');
    if (e.remind >= 0) maybeAskNotify();
  } else if (kind === 'habit') {
    const h = item || { id: uid(), log: {}, created: today(), order: state.habits.length };
    Object.assign(h, { name: title, goal: val('f_goal'), freq: og('freq') || 'daily', color: og('color') || '#10b981', icon: og('icon') || 'target' });
    if (!item) state.habits.push(h);
    save('habits');
  } else if (kind === 'block') {
    const p = getPlan(S.pd, true), b = item || { id: uid(), done: false, taskId: '' };
    const m = Math.round(+val('f_min'));
    Object.assign(b, { title, min: m >= 5 && m <= 720 ? m : (+og('min') || 30), kind: og('kind') || 'task', cat: og('cat') || 'inne' });
    if (!item) p.items.push(b);
    save('plans');
  }
  const wasEdit = !!item;
  closeSheet(); render(true);
  toast(wasEdit ? 'Zapisano zmiany' : 'Dodano');
}

function deleteItem() {
  const { kind, item } = cur;
  const list = kind === 'task' ? state.tasks : kind === 'event' ? state.events : kind === 'habit' ? state.habits : getPlan(S.pd).items;
  const i = list.indexOf(item); if (i < 0) return;
  list.splice(i, 1);
  const key = { task: 'tasks', event: 'events', habit: 'habits', block: 'plans' }[kind];
  save(key); closeSheet(); render(true);
  toast('Usunięto', () => { list.splice(i, 0, item); save(key); render(true); });
}

let askedNotify = false;
function maybeAskNotify() {
  if (askedNotify || state.settings.notify || !('Notification' in self) || Notification.permission === 'denied') return;
  askedNotify = true;
  setTimeout(() => openSheet('confirm', null, { title: 'Włączyć przypomnienia?', text: 'Aplikacja pokaże powiadomienie o ustawionej porze, gdy jest otwarta lub działa w tle.', ok: 'Włącz', onConfirm: async () => { state.settings.notify = await enableNotifications(); save('settings'); render(true); } }), 450);
}

const STARTER = [['Czytanie książki', '20 stron', 'daily', '#e5533d', 'book'], ['Trening', '45 minut', 'x4', '#f97316', 'dumb'], ['Angielski', '15 minut', 'daily', '#8b5cf6', 'lang'], ['Picie wody', '2 litry', 'daily', '#0ea5e9', 'drop'], ['Medytacja', '10 minut', 'daily', '#10b981', 'leaf'], ['Wczesne wstawanie', 'przed 6:30', 'weekdays', '#ca8a04', 'rise']];
function addStarter() {
  STARTER.forEach(([name, goal, freq, color, icon], i) => { if (!state.habits.some(h => h.name === name)) state.habits.push({ id: uid(), name, goal, freq, color, icon, log: {}, created: today(), order: state.habits.length + i }); });
  save('habits');
}

// ---- Dodawanie głosem ----
const V = { listening: false, text: '', parsed: null, note: '' };
let rec = null;
function stopListening() { if (rec) { rec.stop(); rec = null; } V.listening = false; }
function refreshVoice() {
  if (cur?.kind !== 'voice') return;
  const btn = sheet.querySelector('.micbtn'), st = $('#vstatus');
  btn.classList.toggle('on', V.listening); btn.dataset.a = V.listening ? 'vstop' : 'vlisten';
  st.textContent = V.listening ? 'Słucham… mów teraz' : V.note || 'Stuknij mikrofon albo wpisz poniżej';
  const ta = $('#vtext'); if (ta && document.activeElement !== ta) ta.value = V.text;
  $('#vprev').innerHTML = V.parsed ? F.voicePreview(V.parsed) : '';
}
function withType(p, type) {
  p = { ...p, type };
  if (type === 'event') { p.date ||= today(); p.time ||= '09:00'; p.end ||= hm(Math.min(mins(p.time) + 60, 1439)); if (p.remind < 0) p.remind = 10; if (p.cat === 'inne') p.cat = 'praca'; }
  if (type === 'habit') p.freq ||= 'daily';
  return p;
}
function reparse() { const keep = V.parsed && V.forced ? V.parsed.type : null; V.parsed = V.text.trim() ? parseSpeech(V.text) : null; if (V.parsed && keep) V.parsed = withType(V.parsed, keep); }
function startListening() {
  if (!speechSupported()) { V.note = 'Stuknij w pole poniżej i użyj mikrofonu na klawiaturze.'; refreshVoice(); setTimeout(() => $('#vtext')?.focus(), 100); return; }
  stopListening(); V.listening = true; V.note = ''; V.forced = false; refreshVoice();
  rec = listen({
    onText: txt => { V.text = txt; reparse(); refreshVoice(); },
    onEnd: txt => { rec = null; V.listening = false; if (txt) V.text = txt; reparse(); V.note = V.text ? 'Sprawdź i stuknij „Dodaj”' : 'Nic nie usłyszałem. Spróbuj jeszcze raz.'; refreshVoice(); },
    onError: err => {
      rec = null; V.listening = false;
      V.note = err === 'no-speech' ? 'Nic nie usłyszałem. Spróbuj jeszcze raz.'
        : err === 'not-allowed' ? 'Brak zgody na mikrofon. Możesz wpisać polecenie lub użyć mikrofonu na klawiaturze.'
        : 'Rozpoznawanie mowy jest tu niedostępne. Stuknij w pole i użyj mikrofonu na klawiaturze.';
      refreshVoice(); if (err !== 'no-speech') setTimeout(() => $('#vtext')?.focus(), 100);
    }
  });
}
function openVoice() {
  Object.assign(V, { listening: false, text: '', parsed: null, note: '', forced: false });
  openSheet('voice');
  startListening();
}
const HAB_ICON = [[/czyta|książ/, 'book'], [/trening|siłow|ćwicz|biega/, 'dumb'], [/angiel|język|niemiec|hiszp/, 'lang'], [/wod|pić|pici/, 'drop'], [/medyt|oddech|joga/, 'leaf'], [/wstaw|pobud/, 'rise'], [/sen|spać|spani/, 'bed'], [/muzyk|gitar|pian/, 'music'], [/pisa|dziennik/, 'pen'], [/oszczęd|wydat|budżet/, 'wallet']];
function addFromVoice() {
  const p = V.parsed; if (!p?.title) return;
  let msg = '', undo;
  if (p.type === 'habit') {
    const h = { id: uid(), name: p.title, goal: '', freq: p.freq || 'daily', color: ['#10b981', '#0ea5e9', '#8b5cf6', '#f97316', '#e5533d', '#ca8a04'][state.habits.length % 6], icon: (HAB_ICON.find(([r]) => r.test(p.title.toLowerCase())) || [0, 'target'])[1], log: {}, created: today(), order: state.habits.length };
    state.habits.push(h); save('habits'); msg = 'Dodano nawyk: ' + h.name; undo = () => { state.habits.splice(state.habits.indexOf(h), 1); save('habits'); render(true); };
  } else if (p.type === 'event') {
    const e = { id: uid(), title: p.title, date: p.date || today(), start: p.time || '09:00', end: p.end || hm(Math.min(mins(p.time || '09:00') + 60, 1439)), cat: p.cat, loc: '', desc: '', repeat: p.repeat || 'none', until: '', remind: p.remind };
    state.events.push(e); save('events'); msg = `Dodano do kalendarza: ${dayLabel(e.date)} ${e.start}`; undo = () => { state.events.splice(state.events.indexOf(e), 1); save('events'); render(true); };
    if (e.remind >= 0) maybeAskNotify();
  } else {
    const t = { id: uid(), title: p.title, notes: '', date: p.date, time: p.time, priority: p.priority, cat: p.cat, star: p.star, done: false, doneAt: '', remind: p.remind, created: new Date().toISOString() };
    state.tasks.push(t); save('tasks'); msg = 'Dodano zadanie' + (t.date ? ': ' + dayLabel(t.date).toLowerCase() : ''); undo = () => { state.tasks.splice(state.tasks.indexOf(t), 1); save('tasks'); render(true); };
    if (t.remind >= 0) maybeAskNotify();
  }
  closeSheet(); render(true); toast(msg, undo);
}
function editFromVoice() {
  const p = V.parsed; if (!p) return;
  const kind = p.type;
  const draft = kind === 'habit' ? { name: p.title, freq: p.freq || 'daily' }
    : kind === 'event' ? { title: p.title, date: p.date || today(), start: p.time || '09:00', end: p.end, cat: p.cat, repeat: p.repeat, remind: p.remind }
    : { title: p.title, date: p.date, time: p.time, priority: p.priority, cat: p.cat, star: p.star, remind: p.remind };
  stopListening(); openSheet(kind, null, { draft });
}

// ---- Obsługa kliknięć ----
app.addEventListener('click', async e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, v = el.dataset.v, id = el.dataset.id;
  const find = list => list.find(x => x.id === id);
  switch (a) {
    case 'tab': S.tab = v; if (v === 'cal') { S.cd = today(); S.cm = today().slice(0, 8) + '01'; } render(); break;
    case 'tv': S.tab = 'tasks'; S.tv = v; render(!!el.closest('#vchips')); break;
    case 'pf': S.pf = +v; render(true); break;
    case 'chk': {
      const t = find(state.tasks); if (!t) break;
      toggleTask(t); el.classList.add('pop'); el.parentElement.classList.toggle('x', t.done);
      navigator.vibrate?.(t.done ? 12 : 0);
      setTimeout(() => render(true), t.done ? 380 : 0);
      if (t.done) toast('Zrobione: ' + t.title, () => { toggleTask(t); render(true); });
      break;
    }
    case 'et': openSheet('task', find(state.tasks)); break;
    case 'ee': openSheet('event', find(state.events)); break;
    case 'eh': openSheet('habit', find(state.habits)); break;
    case 'hd': openSheet('hdetail', find(state.habits)); break;
    case 'ep': openSheet('block', getPlan(S.pd).items.find(x => x.id === id)); break;
    case 'cv': S.cv = v; if (v === 'mies') S.cm = S.cd.slice(0, 8) + '01'; render(); break;
    case 'cm': { const d = fromKey(S.cm); d.setMonth(d.getMonth() + +v); S.cm = toKey(d); render(true); break; }
    case 'cd': S.cd = v; if (S.cv === 'mies') S.cm = v.slice(0, 8) + '01'; render(S.cv === 'mies'); break;
    case 'cday': S.cd = v; S.cv = 'dzien'; render(); break;
    case 'cs': S.cd = addDays(S.cd, +v); render(); break;
    case 'ctoday': S.cd = today(); S.cm = today().slice(0, 8) + '01'; render(); break;
    case 'hab': { const h = find(state.habits); if (!h) break; toggleHabit(h, el.dataset.k); navigator.vibrate?.(h.log[el.dataset.k] ? 12 : 0); render(true); break; }
    case 'habd': { const h = find(state.habits); if (!h) break; toggleHabit(h, el.dataset.k); const top = sheet.scrollTop; sheet.innerHTML = F.habitDetailSheet(h); sheet.scrollTop = top; render(true); break; }
    case 'starter': addStarter(); render(); toast('Dodano 6 nawyków'); break;
    case 'plan': S.tab = 'plan'; S.pd = v || today(); render(); break;
    case 'pd': S.pd = v; render(); break;
    case 'pshift': S.pd = addDays(S.pd, +v); render(); break;
    case 'px': {
      const it = getPlan(S.pd).items.find(x => x.id === id); if (!it) break;
      it.done = !it.done;
      const t = it.taskId && state.tasks.find(x => x.id === it.taskId);
      if (t && t.done !== it.done) toggleTask(t);
      save('plans'); render(true); break;
    }
    case 'addbr': getPlan(S.pd, true).items.push({ id: uid(), title: 'Przerwa', min: 15, kind: 'break', cat: 'inne', done: false, taskId: '' }); save('plans'); render(true); toast('Dodano przerwę'); break;
    case 'pull': { addTasksToPlan(S.pd); render(true); toast('Wstawiono do planu'); break; }
    case 'pclear': openSheet('confirm', null, { title: 'Wyczyścić plan?', text: 'Bloki z planu tego dnia zostaną usunięte. Zadania na liście zostają.', ok: 'Wyczyść', onConfirm: () => { const old = state.plans[S.pd]; delete state.plans[S.pd]; save('plans'); render(true); toast('Wyczyszczono plan', () => { state.plans[S.pd] = old; save('plans'); render(true); }); } }); break;
    case 'e2plan': { const ev = cur.item, k = ev.date >= today() ? ev.date : today(); getPlan(k, true).items.push({ id: uid(), title: ev.title, min: Math.max(15, mins(ev.end) - mins(ev.start)), kind: 'event', cat: ev.cat, done: false, taskId: '' }); save('plans'); closeSheet(); toast('Dodano do planu: ' + dayLabel(k)); break; }
    case 'theme': { const dark = document.documentElement.dataset.dark === '1'; state.settings.theme = dark ? 'light' : 'dark'; save('settings'); applyTheme(); render(true); break; }
    case 'theme-set': state.settings.theme = v; save('settings'); applyTheme(); render(true); break;
    case 'notify': {
      if (state.settings.notify) state.settings.notify = false;
      else { state.settings.notify = await enableNotifications(); if (!state.settings.notify) toast('Brak zgody na powiadomienia'); }
      save('settings'); render(true); break;
    }
    case 'ntest': showNotification('Planner', 'Tak będą wyglądać przypomnienia.', 'test'); break;
    case 'export': {
      await flush();
      await saveFile(`planner-kopia-${today()}.json`, exportData(), 'application/json');
      state.settings.lastBackup = new Date().toISOString(); save('settings'); render(true); toast('Kopia zapasowa gotowa'); break;
    }
    case 'wipe': openSheet('confirm', null, { title: 'Usunąć wszystkie dane?', text: 'Zadania, wydarzenia, nawyki i plany zostaną trwale usunięte z tego urządzenia. Najpierw zrób kopię zapasową.', ok: 'Usuń wszystko', onConfirm: () => { resetAll(); state.settings.onboarded = true; save(); applyTheme(); S.tab = 'today'; render(); toast('Usunięto dane'); } }); break;
    case 'install': if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice; if (r.outcome === 'accepted') { installEvt = null; ctx.canInstall = false; render(true); } } break;
    case 'fab': if (fabLong) { fabLong = false; break; } openSheet('pick'); break;
    case 'voice': stopListening(); Object.assign(V, { listening: false, text: '', parsed: null, note: '', forced: false }); openSheet('voice'); startListening(); break;
    case 'vlisten': startListening(); break;
    case 'vstop': stopListening(); refreshVoice(); break;
    case 'vtype': if (V.parsed) { V.parsed = withType(V.parsed, v); V.forced = true; refreshVoice(); } break;
    case 'vadd': addFromVoice(); break;
    case 'vedit': editFromVoice(); break;
    case 'new': if (v === 'block' && S.tab !== 'plan') { S.tab = 'plan'; S.pd = today(); render(); } openSheet(v); break;
    case 'close': closeSheet(); break;
    case 'opt': {
      const g = el.parentElement;
      g.querySelectorAll('.opt').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-checked', b === el); });
      if (g.dataset.g === 'min') { const m = sheet.querySelector('#f_min'); if (m) m.value = v; }
      break;
    }
    case 'qdate': { const d = $('#f_date'); d.value = v === '+1' ? addDays(today(), 1) : v === '+7' ? addDays(today(), 7) : v; break; }
    case 'save': saveSheet(); break;
    case 'del': deleteItem(); break;
    case 'confirm': { const fn = cur?.onConfirm; closeSheet(); setTimeout(() => fn?.(), 50); break; }
    case 'onboard': {
      state.settings.name = val('f_title'); state.settings.onboarded = true;
      if (og('starter') === '1') addStarter();
      save(); cur = null; app.classList.remove('open'); if (history.state?.sheet) history.back(); render(); break;
    }
    case 'ics': {
      const { kind, item } = cur;
      if (kind === 'task' && !item.date) { toast('Najpierw ustaw termin'); break; }
      await saveFile(`${item.title.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40) || 'wydarzenie'}.ics`, buildICS(item, kind), 'text/calendar');
      break;
    }
    case 'undo': if (undoFn) { const f = undoFn; undoFn = null; f(); $('#toast').classList.remove('on'); } break;
  }
});

// Przytrzymanie przycisku + otwiera od razu dodawanie głosem
let fabTimer = null, fabLong = false;
const fab = $('.fab');
fab.addEventListener('pointerdown', () => { fabLong = false; fabTimer = setTimeout(() => { fabLong = true; navigator.vibrate?.(15); openVoice(); }, 500); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => fab.addEventListener(ev, () => clearTimeout(fabTimer)));
fab.addEventListener('contextmenu', e => e.preventDefault());

// Klik w pustą godzinę w widoku dnia/tygodnia → nowe wydarzenie o tej godzinie
scr.addEventListener('dblclick', e => addAtHour(e));
let lastTap = 0;
scr.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') return; const n = Date.now(); if (n - lastTap < 320) addAtHour(e); lastTap = n; });
function addAtHour(e) {
  const col = e.target.closest('.col'); if (!col || e.target.closest('.blk')) return;
  const r = col.getBoundingClientRect(), ph = PH[S.cv];
  const m = Math.max(0, Math.min(23 * 60, Math.floor(((e.clientY - r.top) / ph * 60 + H0 * 60) / 30) * 30));
  openSheet('event', null, { date: col.dataset.day, start: hm(m), end: hm(Math.min(m + 60, 23 * 60 + 59)) });
}

app.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'cf') { S.cf = t.value; render(true); }
  else if (t.id === 'pstart' && t.value) { getPlan(S.pd, true).start = t.value; save('plans'); render(true); }
  else if (t.id === 's_name') { state.settings.name = t.value.trim().slice(0, 60); save('settings'); toast('Zapisano'); }
  else if (t.id === 'f_repeat') { $('#untilWrap').hidden = t.value === 'none'; }
  else if (t.id === 'importFile' && t.files[0]) {
    const file = t.files[0];
    if (file.size > 20e6) { toast('Plik jest za duży'); return; }
    file.text().then(text => openSheet('confirm', null, { title: 'Przywrócić kopię?', text: 'Obecne dane na tym urządzeniu zostaną zastąpione danymi z pliku.', ok: 'Przywróć', onConfirm: () => {
      try { const n = importData(text); applyTheme(); render(); toast(`Przywrócono: ${n.tasks} zadań, ${n.events} wydarzeń, ${n.habits} nawyków`); }
      catch (err) { toast(err.message); }
    } }));
    t.value = '';
  }
});
app.addEventListener('input', e => {
  if (e.target.id === 'q') { S.q = e.target.value; render(true); }
  if (e.target.id === 'vtext') { if (V.listening) { stopListening(); V.note = 'Sprawdź i stuknij „Dodaj”'; refreshVoice(); } V.text = e.target.value; reparse(); $('#vprev').innerHTML = V.parsed ? F.voicePreview(V.parsed) : ''; }
  if (e.target.classList.contains('err') && e.target.value.trim()) e.target.classList.remove('err');
});
app.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Enter' && e.target.id === 'vtext') { e.preventDefault(); e.target.blur(); if (V.parsed?.title) addFromVoice(); }
  if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'search' && cur && ['task', 'event', 'habit', 'block'].includes(cur.kind)) { e.preventDefault(); saveSheet(); }
  if (e.key === 'Enter' && e.target.id === 'f_title' && cur?.kind === 'onboard') { e.preventDefault(); sheet.querySelector('[data-a=onboard]').click(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.a === 'habd') { e.preventDefault(); e.target.click(); }
});

// ---- Przeciąganie bloków w „Mój dzień” ----
let dr = null;
scr.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-grip]'); if (!g) return;
  e.preventDefault();
  const row = g.closest('.pl'), rows = [...$('#pls').children];
  g.setPointerCapture(e.pointerId);
  dr = { row, y: e.clientY, rows, me: rows.indexOf(row), to: rows.indexOf(row), h: row.getBoundingClientRect().height, mids: rows.map(x => { const b = x.getBoundingClientRect(); return b.top + b.height / 2; }), st: scr.scrollTop };
  row.classList.add('drag'); document.body.classList.add('dragging');
  navigator.vibrate?.(8);
});
scr.addEventListener('pointermove', e => {
  if (!dr) return;
  // przewijanie przy krawędzi ekranu
  const sr = scr.getBoundingClientRect();
  if (e.clientY > sr.bottom - 120) scr.scrollTop += 8; else if (e.clientY < sr.top + 60) scr.scrollTop -= 8;
  const dy = e.clientY - dr.y + (scr.scrollTop - dr.st), mid = dr.mids[dr.me] + dy;
  dr.row.style.transform = `translateY(${dy}px)`;
  let to = dr.me;
  dr.mids.forEach((m, i) => { if (i > dr.me && mid > m) to = i; if (i < dr.me && mid < m && to === dr.me) to = i; });
  dr.to = to;
  dr.rows.forEach((x, i) => { if (i === dr.me) return; let sh = 0; if (i > dr.me && i <= to) sh = -dr.h; if (i < dr.me && i >= to) sh = dr.h; x.style.transition = 'transform .15s'; x.style.transform = sh ? `translateY(${sh}px)` : ''; });
});
function endDrag() {
  if (!dr) return;
  const items = getPlan(S.pd).items, { me, to } = dr;
  const [m] = items.splice(me, 1); items.splice(to, 0, m);
  dr = null; document.body.classList.remove('dragging');
  if (to !== me) save('plans');
  render(true);
}
scr.addEventListener('pointerup', endDrag);
scr.addEventListener('pointercancel', endDrag);

// ---- Instalacja i Service Worker ----
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; ctx.canInstall = true; if (S.tab === 'settings') render(true); });
addEventListener('appinstalled', () => { installEvt = null; ctx.canInstall = false; toast('Zainstalowano aplikację'); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('Dostępna nowa wersja – uruchom aplikację ponownie'); });
    });
  }).catch(err => console.warn('SW', err));
}

// ---- Zmiana dnia o północy / powrót do aplikacji ----
function tick() {
  const t = today();
  if (t !== lastDay) { if (S.cd === lastDay) S.cd = t; if (S.pd === lastDay) S.pd = t; lastDay = t; render(true); }
}
setInterval(tick, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); if (!app.classList.contains('open') && !dr) render(true); } });
onExternalChange(() => { applyTheme(); if (!app.classList.contains('open')) render(true); });

// ---- Start ----
(async () => {
  await load();
  applyTheme();
  render();
  $('.fab').innerHTML = ic('plus', 28, 2.4);
  document.body.classList.add('ready');
  if (!state.settings.onboarded) openSheet('onboard');
  startReminderLoop();
  if (location.hash === '#new') openSheet('task');
})();

// eksport dla testów w konsoli
self.planner = { state, S, render };
