// Ekran „Zadania” – widoki, filtry, wyszukiwanie.
import { state } from '../store.js';
import { esc, ic, CATS, PRI, dayLabel, fmt, today, diffDays } from '../util.js';
import { VIEWS, sortTasks } from '../model.js';
import { taskRow, empty } from '../components.js';

export function renderTasks(S) {
  const V = VIEWS.find(v => v[0] === S.tv) || VIEWS[0];
  const q = S.q.trim().toLowerCase();
  const L = state.tasks.filter(V[2]).filter(t => (!S.pf || t.priority === S.pf) && (!S.cf || t.cat === S.cf) && (!q || (t.title + ' ' + t.notes).toLowerCase().includes(q)));
  let body;
  if (['nad', 'all', 'done', 'zal'].includes(V[0])) {
    const desc = V[0] === 'done';
    const key = t => desc ? (t.doneAt || t.date || '') : (t.date || '9999');
    L.sort((a, b) => (desc ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))) || sortTasks(a, b));
    const groups = [];
    L.forEach(t => { const k = key(t); const g = groups.at(-1); if (g && g[0] === k) g[1].push(t); else groups.push([k, [t]]); });
    body = groups.map(([k, ts]) => `<div class="gh">${k === '9999' || !k ? 'Bez terminu' : (desc ? 'Ukończone: ' : '') + dayLabel(k) + (Math.abs(diffDays(k, today())) > 1 ? '' : ', ' + fmt(k, { day: 'numeric', month: 'long' }))}</div>${ts.map(t => taskRow(t)).join('')}`).join('');
  } else body = L.sort(sortTasks).map(t => taskRow(t, { showDate: V[0] === 'bez' })).join('');

  const emptyMsg = q || S.pf || S.cf ? empty('search', 'Brak wyników', 'Zmień filtry lub wyszukiwanie.')
    : V[0] === 'zal' ? empty('check', 'Nic zaległego', 'Wszystko na bieżąco. Tak trzymaj!')
    : V[0] === 'done' ? empty('check', 'Jeszcze nic', 'Odhaczone zadania pojawią się tutaj.')
    : empty('list', 'Pusto', 'Dodaj zadanie przyciskiem +');

  return `<header class="hd"><div><div class="dt">Zadania</div><h1>${V[1]}</h1></div><button class="ib" data-a="new" data-v="task" aria-label="Nowe zadanie">${ic('plus', 20)}</button></header>
  <div class="chips" id="vchips">${VIEWS.map(v => `<button class="chip${v[0] === V[0] ? ' on' : ''}" data-a="tv" data-v="${v[0]}">${v[1]}<b>${state.tasks.filter(v[2]).length}</b></button>`).join('')}</div>
  <label class="search">${ic('search', 18)}<input id="q" type="search" placeholder="Szukaj zadań" value="${esc(S.q)}" autocomplete="off" enterkeyhint="search"></label>
  <div class="flt">${[[0, 'Każdy priorytet'], [3, 'Wysoki'], [2, 'Średni'], [1, 'Niski']].map(([p, n]) => `<button class="chip${S.pf === p ? ' on' : ''}" data-a="pf" data-v="${p}">${p ? `<i class="dot" style="--c:${PRI[p][1]}"></i>` : ''}${n}</button>`).join('')}
    <select class="sel" id="cf" aria-label="Kategoria"><option value="">Wszystkie kategorie</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${S.cf === k ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></div>
  <div style="margin-top:6px">${body || emptyMsg}</div>`;
}
