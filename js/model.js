// Logika domenowa: zadania, wydarzenia cykliczne, nawyki, plan dnia, statystyki.
import { state, save } from './store.js';
import { today, addDays, diffDays, weekday, mondayOf, fromKey, mins, uid } from './util.js';

// ---- Zadania ----
export const isOverdue = t => !t.done && t.date && t.date < today();
export const sortTasks = (a, b) => (a.done - b.done) || (b.star - a.star) || (b.priority - a.priority) || ((mins(a.time) || 1e4) - (mins(b.time) || 1e4)) || a.title.localeCompare(b.title, 'pl');

export function toggleTask(t) {
  t.done = !t.done;
  t.doneAt = t.done ? today() : '';
  // synchronizacja z blokami w planie dnia
  Object.values(state.plans).forEach(p => p.items.forEach(i => { if (i.taskId === t.id) i.done = t.done; }));
  save('tasks', 'plans');
}

export const VIEWS = [
  ['dzis', 'Dzisiaj', t => t.date === today()],
  ['jutro', 'Jutro', t => t.date === addDays(today(), 1) && !t.done],
  ['nad', 'Nadchodzące', t => t.date > addDays(today(), 1) && !t.done],
  ['zal', 'Zaległe', isOverdue],
  ['bez', 'Bez terminu', t => !t.date && !t.done],
  ['all', 'Wszystkie', t => !t.done],
  ['done', 'Ukończone', t => t.done]
];

// ---- Wydarzenia (z powtarzaniem) ----
export function occursOn(e, k) {
  if (k === e.date) return true;
  if (e.repeat === 'none' || k < e.date || (e.until && k > e.until)) return false;
  const w = weekday(k);
  switch (e.repeat) {
    case 'daily': return true;
    case 'weekdays': return w > 0 && w < 6;
    case 'weekly': return diffDays(k, e.date) % 7 === 0;
    case 'monthly': return fromKey(k).getDate() === fromKey(e.date).getDate();
  }
  return false;
}
export const eventsOn = k => state.events.filter(e => occursOn(e, k)).sort((a, b) => mins(a.start) - mins(b.start));

// ---- Nawyki ----
const target = h => ({ x1: 1, x3: 3, x4: 4, x5: 5 }[h.freq] || 0);
export const isWeekly = h => target(h) > 0;
export const habitDue = (h, k) => h.freq === 'weekdays' ? (weekday(k) > 0 && weekday(k) < 6) : true;
export const weekCount = (h, k) => { const m = mondayOf(k); let n = 0; for (let i = 0; i < 7; i++) if (h.log[addDays(m, i)]) n++; return n; };

export function toggleHabit(h, k) {
  if (h.log[k]) delete h.log[k]; else h.log[k] = true;
  save('habits');
}

export function streak(h) {
  const t = today();
  if (isWeekly(h)) {
    // seria tygodni, w których osiągnięto cel (bieżący tydzień liczy się, gdy cel już osiągnięty)
    let m = mondayOf(t), n = 0;
    if (weekCount(h, m) >= target(h)) n++;
    m = addDays(m, -7);
    while (weekCount(h, m) >= target(h) && n < 520) { n++; m = addDays(m, -7); }
    return { n, unit: 'tyg.' };
  }
  let k = h.log[t] ? t : addDays(t, -1), n = 0, guard = 0;
  while (guard++ < 3650) {
    if (!habitDue(h, k)) { k = addDays(k, -1); continue; }
    if (!h.log[k]) break;
    n++; k = addDays(k, -1);
  }
  return { n, unit: 'dni' };
}

// skuteczność nawyku w ostatnich `days` dniach (0..1)
export function habitRate(h, days) {
  const t = today(), from = [addDays(t, -days + 1), h.created].sort().pop();
  const span = diffDays(t, from) + 1;
  if (span <= 0) return 0;
  if (isWeekly(h)) {
    const goal = target(h) * span / 7;
    let done = 0; for (let i = 0; i < span; i++) if (h.log[addDays(from, i)]) done++;
    return Math.min(1, done / Math.max(goal, 1));
  }
  let due = 0, done = 0;
  for (let i = 0; i < span; i++) { const k = addDays(from, i); if (habitDue(h, k)) { due++; if (h.log[k]) done++; } }
  return due ? done / due : 0;
}

// ---- Plan dnia ----
export function getPlan(k, create) {
  if (!state.plans[k] && create) state.plans[k] = { start: '08:00', items: [] };
  return state.plans[k] || { start: '08:00', items: [] };
}
export function addTasksToPlan(k) {
  const p = getPlan(k, true);
  const list = state.tasks.filter(t => t.date === k && !t.done && !p.items.some(i => i.taskId === t.id)).sort(sortTasks);
  list.forEach(t => p.items.push({ id: uid(), title: t.title, min: 30, kind: 'task', cat: t.cat, done: false, taskId: t.id }));
  eventsOn(k).forEach(e => { if (!p.items.some(i => i.title === e.title && i.kind === 'event')) p.items.push({ id: uid(), title: e.title, min: Math.max(15, mins(e.end) - mins(e.start)), kind: 'event', cat: e.cat, done: false, taskId: '' }); });
  save('plans');
  return list.length;
}

// ---- Statystyki ----
export function dayStats(k) {
  const planned = state.tasks.filter(t => t.date === k);
  return { planned: planned.length, done: planned.filter(t => t.done).length, completed: state.tasks.filter(t => t.doneAt === k).length };
}
