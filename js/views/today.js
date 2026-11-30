// Ekran „Dzisiaj” – podsumowanie dnia.
import { state } from '../store.js';
import { esc, ic, today, addDays, fmt, WD, weekday, mins, nowMins, plural } from '../util.js';
import { sortTasks, isOverdue, eventsOn, dayStats, streak, habitDue } from '../model.js';
import { taskRow, eventRow, empty } from '../components.js';

export function renderToday() {
  const t = today(), tt = state.tasks.filter(x => x.date === t), dn = tt.filter(x => x.done).length;
  const pc = tt.length ? Math.round(dn / tt.length * 100) : 0;
  const top = [...tt].sort(sortTasks).slice(0, 6);
  const od = state.tasks.filter(isOverdue).sort(sortTasks);
  const n = nowMins();
  const up = [];
  for (let i = 0; i < 7 && up.length < 4; i++) { const k = addDays(t, i); eventsOn(k).forEach(e => { if (i > 0 || mins(e.end) > n) up.push([e, k]); }); }
  const hr = new Date().getHours(), g = hr < 5 ? 'Dobrej nocy' : hr < 18 ? 'Dzień dobry' : 'Dobry wieczór';
  const name = state.settings.name ? `, ${esc(state.settings.name)}` : '';
  const week = []; for (let i = -6; i <= 0; i++) week.push([addDays(t, i), dayStats(addDays(t, i))]);
  const wd = week.reduce((s, a) => s + a[1].done, 0), wp = week.reduce((s, a) => s + a[1].planned, 0), wc = week.reduce((s, a) => s + a[1].completed, 0);
  const tmr = addDays(t, 1), tmrPlan = state.plans[tmr]?.items.length || 0;
  const habToday = state.habits.filter(h => habitDue(h, t)), habDone = habToday.filter(h => h.log[t]).length;
  const best = state.habits.map(h => [h, streak(h)]).sort((a, b) => b[1].n - a[1].n)[0];

  return `<header class="hd"><div><div class="dt">${fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>${g}${name}</h1></div>
    <div class="hd-btns"><button class="ib" data-a="theme" aria-label="Zmień motyw">${ic(document.documentElement.dataset.dark === '1' ? 'sun' : 'moon', 20)}</button><button class="ib" data-a="tab" data-v="settings" aria-label="Ustawienia">${ic('gear', 20)}</button></div></header>
  <section class="card"><div class="row"><div class="sp">
    <div class="big">${pc}%</div><div class="mut">${tt.length ? `${dn} z ${tt.length} ${plural(tt.length, 'zadania', 'zadań', 'zadań')} na dziś wykonane` : 'Brak zadań na dziś'}</div></div>
    <button class="pill" data-a="plan" data-v="${t}">Mój dzień ${ic('cr', 16, 2.4)}</button></div>
    <div class="bar" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pc}%"></i></div>
    ${habToday.length ? `<div class="mut" style="margin-top:10px">Nawyki: ${habDone} z ${habToday.length}</div>` : ''}</section>
  ${hr >= 17 ? `<button class="card eve" data-a="plan" data-v="${tmr}"><span class="icn">${ic('moon', 22)}</span><span class="sp"><b>${tmrPlan ? 'Plan na jutro' : 'Zaplanuj jutro'}</b><div class="mut">${tmrPlan ? `${tmrPlan} ${plural(tmrPlan, 'blok', 'bloki', 'bloków')} w planie. Sprawdź lub popraw.` : 'Ułóż plan wieczorem, a rano od razu wiesz, od czego zacząć.'}</div></span>${ic('cr', 18)}</button>` : ''}
  <h2>Najważniejsze na dziś <button class="lnk" data-a="tv" data-v="dzis">Wszystkie</button></h2>
  <div>${top.map(x => taskRow(x)).join('') || empty('check', 'Czysty dzień', 'Dodaj zadanie przyciskiem +')}</div>
  ${od.length ? `<h2>Zaległe <button class="lnk" data-a="tv" data-v="zal">${od.length > 4 ? 'Wszystkie ' + od.length : 'Pokaż'}</button></h2><div>${od.slice(0, 4).map(x => taskRow(x)).join('')}</div>` : ''}
  <h2>Najbliższe wydarzenia <button class="lnk" data-a="tab" data-v="cal">Kalendarz</button></h2>
  <div class="card tight">${up.slice(0, 4).map(([e, k]) => eventRow(e, k, true)).join('') || '<p class="mut">Brak wydarzeń w najbliższym tygodniu.</p>'}</div>
  <h2>Ostatnie 7 dni <button class="lnk" data-a="tab" data-v="stats">Statystyki</button></h2>
  <div class="card" style="margin-top:6px"><div class="row"><div class="sp"><b>${wc} ${plural(wc, 'zadanie wykonane', 'zadania wykonane', 'zadań wykonanych')}</b>
    <div class="mut">${wp ? `Realizacja planu ${Math.round(wd / wp * 100)}%` : 'Zaplanuj zadania z datą, by śledzić realizację'}</div></div>
    ${best && best[1].n ? `<span class="fl">${ic('flame', 16, 2)} ${best[1].n} ${best[1].unit} · ${esc(best[0].name)}</span>` : ''}</div>
    <div class="wk">${week.map(([k, s]) => `<div class="${k === t ? 'td' : ''}"><i><u style="height:${s.planned ? s.done / s.planned * 100 : 0}%"></u></i>${WD[weekday(k)]}</div>`).join('')}</div></div>`;
}
