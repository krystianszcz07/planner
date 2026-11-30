// Ekran „Nawyki”.
import { state } from '../store.js';
import { esc, ic, today, addDays, fromKey, WD, mondayOf, HABIT_FREQ, plural, fmt } from '../util.js';
import { streak, habitDue, isWeekly, weekCount, habitRate } from '../model.js';
import { empty } from '../components.js';

const freqLabel = f => (HABIT_FREQ.find(x => x[0] === f) || HABIT_FREQ[0])[1];
const TARGET = { x1: 1, x3: 3, x4: 4, x5: 5 };

export const habitsSorted = () => [...state.habits].sort((a, b) => a.order - b.order || a.created.localeCompare(b.created));

function card(h, t) {
  const s = streak(h), due = habitDue(h, t);
  const days = [-6, -5, -4, -3, -2, -1, 0].map(i => addDays(t, i));
  const sub = isWeekly(h) ? `${weekCount(h, t)}/${TARGET[h.freq]} w tym tygodniu` : freqLabel(h.freq);
  return `<section class="card" style="--c:${h.color}"><div class="hab">
    <button class="hic" data-a="hd" data-id="${esc(h.id)}" aria-label="Szczegóły">${ic(h.icon, 22)}</button>
    <button class="tb" data-a="hd" data-id="${esc(h.id)}"><div class="hn">${esc(h.name)}</div><div class="tm">${h.goal ? `<span>${esc(h.goal)}</span>` : ''}<span>${sub}</span><span class="fl">${ic('flame', 14, 2)}${s.n} ${s.unit}</span></div></button>
    <button class="hbig${h.log[t] ? ' x' : ''}${due ? '' : ' rest'}" data-a="hab" data-id="${esc(h.id)}" data-k="${t}" aria-label="Odhacz dziś">${ic('check', 22, 3)}</button></div>
    <div class="d7">${days.map(k => `<button class="${h.log[k] ? 'x' : ''}${habitDue(h, k) ? '' : ' off'}" data-a="hab" data-id="${esc(h.id)}" data-k="${k}" aria-label="${fmt(k, { weekday: 'long', day: 'numeric' })}"><i></i>${WD[fromKey(k).getDay()]}</button>`).join('')}</div></section>`;
}

export function renderHabits() {
  const t = today(), list = habitsSorted();
  const due = list.filter(h => habitDue(h, t)), dn = due.filter(h => h.log[t]).length;
  const st = addDays(mondayOf(t), -28), cells = [];
  for (let i = 0; i < 35; i++) cells.push(addDays(st, i));
  if (!list.length) return `<header class="hd"><div><div class="dt">Nawyki</div><h1>Nawyki</h1></div></header>
    ${empty('target', 'Zacznij od jednego nawyku', 'Małe codzienne kroki robią największą różnicę.')}
    <button class="prim" style="width:100%" data-a="new" data-v="habit">Dodaj nawyk</button>
    <button class="ghost" style="margin-top:10px" data-a="starter">Dodaj propozycje: czytanie, trening, angielski, woda, medytacja, wczesne wstawanie</button>`;
  return `<header class="hd"><div><div class="dt">Nawyki · ${fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Dziś ${dn} z ${due.length}</h1></div><button class="ib" data-a="new" data-v="habit" aria-label="Nowy nawyk">${ic('plus', 20)}</button></header>
  <div class="bar"><i style="width:${due.length ? dn / due.length * 100 : 0}%"></i></div>
  ${list.map(h => card(h, t)).join('')}
  <h2>Ostatnie 5 tygodni</h2>
  <div class="card" style="margin-top:6px"><div class="mut">Im ciemniejszy kwadrat, tym więcej nawyków wykonanych danego dnia.</div>
  <div class="hm">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<i class="wd">${x}</i>`).join('')}
  ${cells.map(k => { const d = list.filter(h => habitDue(h, k) && !isWeekly(h) || isWeekly(h)); const v = d.length ? Math.round(list.filter(h => h.log[k]).length / d.length * 100) : 0; return `<i class="${k > t ? 'fut' : ''}" style="--v:${Math.min(100, v)}%" title="${fmt(k, { day: 'numeric', month: 'long' })}: ${v}%"></i>`; }).join('')}</div></div>
  <h2>Skuteczność</h2>
  <div class="card" style="margin-top:6px">${list.map(h => { const r = Math.round(habitRate(h, 30) * 100); return `<div class="hr" style="--c:${h.color}"><span>${esc(h.name)}</span><div class="tr"><i style="width:${r}%"></i></div><b>${r}%</b></div>`; }).join('')}
  <div class="mut" style="margin-top:6px">Ostatnie 30 dni (od dnia dodania nawyku).</div></div>`;
}

// Szczegóły nawyku (w arkuszu): statystyki + historia 12 tygodni do edycji
export function habitDetail(h) {
  const t = today(), s = streak(h), st = addDays(mondayOf(t), -77);
  let best = 0, cur = 0;
  for (let k = h.created < st ? h.created : st; k <= t; k = addDays(k, 1)) { if (!habitDue(h, k)) continue; if (h.log[k]) { cur++; best = Math.max(best, cur); } else if (k < t) cur = 0; }
  const total = Object.keys(h.log).length;
  const cells = []; for (let i = 0; i < 84; i++) cells.push(addDays(st, i));
  return `<div class="tiles" style="margin-top:6px">
    <div class="tile"><div class="big">${s.n}</div><div class="mut">obecna seria (${s.unit})</div></div>
    <div class="tile"><div class="big">${isWeekly(h) ? total : best}</div><div class="mut">${isWeekly(h) ? 'wykonań łącznie' : 'najdłuższa seria (dni)'}</div></div>
    <div class="tile"><div class="big">${Math.round(habitRate(h, 7) * 100)}%</div><div class="mut">skuteczność, 7 dni</div></div>
    <div class="tile"><div class="big">${Math.round(habitRate(h, 30) * 100)}%</div><div class="mut">skuteczność, 30 dni</div></div></div>
    <h2 style="margin-top:18px">Historia 12 tygodni</h2><div class="mut">Stuknij dzień, aby dodać lub cofnąć wykonanie.</div>
    <div class="hm sm" style="--acc:${h.color}">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<i class="wd">${x}</i>`).join('')}
    ${cells.map(k => k > t ? '<i class="fut" style="--v:0%"></i>' : `<i role="button" tabindex="0" data-a="habd" data-id="${esc(h.id)}" data-k="${k}" style="--v:${h.log[k] ? 100 : 0}%;cursor:pointer" title="${fmt(k, { day: 'numeric', month: 'long' })}"></i>`).join('')}</div>
    <p class="mut">Wykonano łącznie ${total} ${plural(total, 'raz', 'razy', 'razy')}. Częstotliwość: ${freqLabel(h.freq)}.</p>`;
}
