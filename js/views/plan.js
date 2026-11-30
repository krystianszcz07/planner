// Widok „Mój dzień” – plan dnia krok po kroku.
import { state } from '../store.js';
import { esc, ic, cat, today, addDays, fmt, hm, mins, nowMins, plural } from '../util.js';
import { getPlan, eventsOn } from '../model.js';
import { catDot, seg } from '../components.js';

export function renderPlan(S) {
  const t = today(), k = S.pd, p = getPlan(k);
  const n = nowMins();
  let cur = mins(p.start);
  const rows = p.items.map(it => {
    const a = cur; cur += it.min;
    const now = k === t && n >= a && n < cur;
    const br = it.kind === 'break';
    return `<div class="pl${br ? ' br' : ''}${it.done ? ' x' : ''}${now ? ' cur' : ''}" data-pid="${esc(it.id)}"><div class="h">${hm(a)}<small>${it.min} min</small></div>
      <div class="pc">${br ? `<span style="color:var(--mut);width:26px;display:grid;place-items:center;flex:none">${ic('coffee', 20)}</span>` : `<button class="chk${it.done ? ' x' : ''}" style="--pc:${cat(it.cat)[1]}" data-a="px" data-id="${esc(it.id)}" aria-label="Odhacz">${ic('check', 15, 3)}</button>`}
      <button class="tb" data-a="ep" data-id="${esc(it.id)}"><div class="tt">${esc(it.title)}</div><div class="tm">${br ? (it.title !== 'Przerwa' ? '<span>Przerwa</span>' : '') : catDot(it.cat)}${it.kind === 'event' ? `<span>${ic('cal', 13)}wydarzenie</span>` : ''}${it.taskId ? `<span>${ic('list', 13)}z listy zadań</span>` : ''}${now ? '<span style="color:var(--acc);font-weight:600">Teraz</span>' : ''}</div></button>
      <button class="grip" data-grip="${esc(it.id)}" aria-label="Przeciągnij, aby zmienić kolejność">${ic('grip', 20, 3)}</button></div></div>`;
  }).join('');
  const left = p.items.filter(i => !i.done && i.kind !== 'break').length;
  const avail = state.tasks.filter(x => x.date === k && !x.done && !p.items.some(i => i.taskId === x.id)).length + eventsOn(k).filter(e => !p.items.some(i => i.kind === 'event' && i.title === e.title)).length;
  const label = k === t ? 'Mój dzień' : k === addDays(t, 1) ? 'Plan na jutro' : 'Plan dnia';
  return `<button class="bk" data-a="tab" data-v="today">${ic('cl', 20, 2.2)}Dzisiaj</button>
  <header class="hd" style="padding-top:0"><div><div class="dt">${fmt(k, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>${label}</h1></div>
    <div class="hd-btns"><button class="ib" data-a="pshift" data-v="-1" aria-label="Poprzedni dzień">${ic('cl', 18)}</button><button class="ib" data-a="pshift" data-v="1" aria-label="Następny dzień">${ic('cr', 18)}</button></div></header>
  ${seg('pd', [[t, 'Dziś'], [addDays(t, 1), 'Jutro']], k)}
  <div class="row" style="margin-top:14px;flex-wrap:wrap"><div class="sp mut">${p.items.length ? `Zostało ${left} ${plural(left, 'zadanie', 'zadania', 'zadań')} · koniec ok. ${hm(cur)}` : 'Plan jest pusty'}</div>
    <label class="row mut" style="gap:8px">Start <input class="inp" id="pstart" type="time" value="${p.start}" style="width:auto;min-height:40px;padding:6px 10px"></label></div>
  <div id="pls" style="margin-top:8px">${rows || `<div class="hint">Ułóż dzień z bloków: dodaj zadania z listy, bloki czasowe i przerwy. Kolejność zmienisz, przeciągając uchwyt po prawej. Godziny przeliczą się same od godziny startu.</div>`}</div>
  ${avail ? `<button class="prim" style="width:100%;margin-top:12px" data-a="pull">Wstaw zadania i wydarzenia z tego dnia (${avail})</button>` : ''}
  <div class="addrow"><button class="ghost" data-a="new" data-v="block">${ic('block', 18)}Blok czasowy</button><button class="ghost" data-a="addbr">${ic('coffee', 18)}Przerwa 15 min</button></div>
  ${p.items.length ? `<button class="lnk" style="margin-top:10px" data-a="pclear">Wyczyść plan</button>` : ''}`;
}
