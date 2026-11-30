// Ekran „Kalendarz” – widok miesiąca, tygodnia i dnia.
import { state } from '../store.js';
import { esc, ic, cat, PRI, today, addDays, fromKey, toKey, fmt, WD, mins, nowMins, mondayOf } from '../util.js';
import { eventsOn, sortTasks } from '../model.js';
import { taskRow, eventRow, seg } from '../components.js';

export const H0 = 0, H1 = 24;
export const PH = { dzien: 56, tydz: 44 };

function grid(days, ph, wk) {
  const n = nowMins(), t = today();
  const hours = Array.from({ length: H1 - H0 }, (_, i) => i ? `<span style="top:${i * ph}px">${String(H0 + i).padStart(2, '0')}:00</span>` : '').join('');
  const cols = days.map(k => {
    // proste rozkładanie nakładających się wydarzeń obok siebie
    const evs = eventsOn(k), lanes = [];
    const placed = evs.map(e => { const a = mins(e.start), b = Math.max(mins(e.end), a + 15); let l = lanes.findIndex(end => end <= a); if (l < 0) { l = lanes.length; lanes.push(b); } else lanes[l] = b; return { e, a, b, l }; });
    const lc = Math.max(1, lanes.length);
    const ev = placed.map(({ e, a, b, l }) => `<button class="blk" data-a="ee" data-id="${esc(e.id)}" style="--c:${cat(e.cat)[1]};top:${(a - H0 * 60) / 60 * ph + 1}px;height:${Math.max((b - a) / 60 * ph - 2, 20)}px;left:calc(${l / lc * 100}% + 2px);right:auto;width:calc(${100 / lc}% - 4px)"><b>${esc(e.title)}</b>${wk ? '' : `${e.start}–${e.end}${e.loc ? ' · ' + esc(e.loc) : ''}`}</button>`).join('');
    const tk = state.tasks.filter(x => x.date === k && x.time).map(x => `<button class="blk tk" data-a="et" data-id="${esc(x.id)}" style="top:${(mins(x.time) - H0 * 60) / 60 * ph + 1}px;height:22px;${wk ? '' : 'left:52%'}"><i class="dot" style="--c:${PRI[x.priority][1]}"></i><b${x.done ? ' style="text-decoration:line-through;opacity:.6"' : ''}>${esc(x.title)}</b></button>`).join('');
    return `<div class="col" data-day="${k}">${ev}${tk}${k === t ? `<div class="now" style="top:${(n - H0 * 60) / 60 * ph}px"></div>` : ''}</div>`;
  }).join('');
  return `<div class="tg ${wk ? 'wkv' : ''}" style="height:${(H1 - H0) * ph}px"><div class="hrs">${hours}</div>
    <div class="cols" style="grid-template-columns:repeat(${days.length},minmax(0,1fr));background:repeating-linear-gradient(var(--line) 0 1px,transparent 1px ${ph}px)">${cols}</div></div>`;
}

export function renderCalendar(S) {
  const t = today(), d = S.cd;
  let body = '';
  if (S.cv === 'mies') {
    const f = fromKey(S.cm), y = f.getFullYear(), m = f.getMonth();
    const st = (f.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), cells = Math.ceil((st + days) / 7) * 7;
    const agenda = [...eventsOn(d).map(e => eventRow(e, d)), ...state.tasks.filter(x => x.date === d).sort(sortTasks).map(x => taskRow(x))];
    body = `<div class="mh"><button class="ib" data-a="cm" data-v="-1" aria-label="Poprzedni miesiąc">${ic('cl', 18)}</button><b>${fmt(f, { month: 'long', year: 'numeric' })}</b><button class="ib" data-a="cm" data-v="1" aria-label="Następny miesiąc">${ic('cr', 18)}</button></div>
    <div class="mg">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<div class="wd">${x}</div>`).join('')}
    ${Array.from({ length: cells }, (_, i) => {
      const dd = new Date(y, m, 1 + i - st), k = toKey(dd);
      const cs = [...new Set([...eventsOn(k).map(e => cat(e.cat)[1]), ...state.tasks.filter(x => x.date === k && !x.done).map(x => cat(x.cat)[1])])].slice(0, 3);
      return `<button class="${dd.getMonth() !== m ? 'om ' : ''}${k === t ? 'tdy ' : ''}${k === d ? 'on' : ''}" data-a="cd" data-v="${k}" aria-label="${fmt(k, { day: 'numeric', month: 'long' })}"><span>${dd.getDate()}</span><em>${cs.map(c => `<i style="--c:${c}"></i>`).join('')}</em></button>`;
    }).join('')}</div>
    <h2><span class="cap">${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</span><button class="lnk" data-a="cv" data-v="dzien">Widok dnia</button></h2>
    <div>${agenda.join('') || '<p class="mut">Wolny dzień. Dodaj wydarzenie przyciskiem +</p>'}</div>`;
  } else {
    const wkS = mondayOf(d), wk = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(wkS, i)), isW = S.cv === 'tydz';
    const title = isW ? `${fmt(wkS, { day: 'numeric', month: 'short' })} – ${fmt(addDays(wkS, 6), { day: 'numeric', month: 'short' })}` : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
    const untimed = isW ? [] : state.tasks.filter(x => x.date === d && !x.time);
    body = `<div class="mh"><button class="ib" data-a="cs" data-v="${isW ? -7 : -1}" aria-label="Wstecz">${ic('cl', 18)}</button><b>${title}</b><button class="ib" data-a="cs" data-v="${isW ? 7 : 1}" aria-label="Dalej">${ic('cr', 18)}</button></div>
    <div class="ds" ${isW ? 'style="margin-left:44px"' : ''}>${wk.map(k => `<button class="${k === t ? 'tdy ' : ''}${k === d && !isW ? 'on' : ''}" data-a="${isW ? 'cday' : 'cd'}" data-v="${k}">${WD[fromKey(k).getDay()]}<span>${fromKey(k).getDate()}</span></button>`).join('')}</div>
    ${untimed.length ? `<div class="card tight" style="margin-top:10px"><div class="gh" style="margin-top:8px">Bez godziny</div>${untimed.sort(sortTasks).map(x => taskRow(x)).join('')}</div>` : ''}
    ${grid(isW ? wk : [d], PH[S.cv], isW)}`;
  }
  return `<header class="hd"><div><div class="dt">Kalendarz</div><h1>${S.cv === 'mies' ? 'Miesiąc' : S.cv === 'tydz' ? 'Tydzień' : 'Dzień'}</h1></div>
    <div class="hd-btns">${d !== t || (S.cv === 'mies' && S.cm !== t.slice(0, 8) + '01') ? `<button class="pill" data-a="ctoday">Dziś</button>` : ''}<button class="ib" data-a="new" data-v="event" aria-label="Nowe wydarzenie">${ic('plus', 20)}</button></div></header>
  ${seg('cv', [['dzien', 'Dzień'], ['tydz', 'Tydzień'], ['mies', 'Miesiąc']], S.cv)}${body}`;
}
