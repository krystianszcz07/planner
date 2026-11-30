// Wspólne elementy interfejsu.
import { esc, ic, cat, PRI, dayLabel, today } from './util.js';
import { isOverdue } from './model.js';

export const catDot = c => `<span><i class="dot" style="--c:${cat(c)[1]}"></i>${cat(c)[0]}</span>`;

export function taskRow(t, { showDate = false } = {}) {
  const od = isOverdue(t);
  const meta = [
    (showDate || od) && t.date ? `<span class="d">${dayLabel(t.date)}</span>` : '',
    !t.date && showDate ? '<span>Bez terminu</span>' : '',
    t.time ? `<span>${ic('clock', 13)}${t.time}</span>` : '',
    catDot(t.cat),
    t.notes ? `<span title="Notatka">${ic('note', 13)}</span>` : '',
    t.remind >= 0 && t.date && t.date >= today() && !t.done ? `<span title="Przypomnienie">${ic('bell', 13)}</span>` : ''
  ].join('');
  return `<div class="task${t.done ? ' x' : ''}${od ? ' od' : ''}" style="--pc:${PRI[t.priority][1]}">
    <button class="chk" data-a="chk" data-id="${esc(t.id)}" aria-label="${t.done ? 'Oznacz jako niewykonane' : 'Oznacz jako wykonane'}">${ic('check', 15, 3)}</button>
    <button class="tb" data-a="et" data-id="${esc(t.id)}"><div class="tt">${esc(t.title)}</div><div class="tm">${meta}</div></button>
    ${t.star ? `<span class="star" title="Ważne">${ic('star', 16, 2)}</span>` : ''}</div>`;
}

const REP = { daily: 'Codziennie', weekdays: 'Pn–pt', weekly: 'Co tydzień', monthly: 'Co miesiąc' };
export function eventRow(e, k, showDay) {
  return `<button class="ev" data-a="ee" data-id="${esc(e.id)}"><div class="h">${e.start}<small>${e.end}</small></div><div>
    <div class="t"><i class="dot" style="--c:${cat(e.cat)[1]}"></i>${esc(e.title)}</div>
    <div class="tm">${showDay ? `<span>${dayLabel(k)}</span>` : ''}${e.loc ? `<span>${ic('pin', 13)}${esc(e.loc)}</span>` : ''}${e.repeat !== 'none' ? `<span>${ic('rep', 13)}${REP[e.repeat]}</span>` : ''}</div></div></button>`;
}

export const empty = (icon, title, text) => `<div class="empty">${ic(icon, 36, 2)}<b>${title}</b><div>${text}</div></div>`;
export const seg = (act, items, cur) => `<div class="seg">${items.map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" data-a="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;
