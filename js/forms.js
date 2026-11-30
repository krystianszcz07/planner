// Formularze w arkuszu (bottom sheet): zadanie, wydarzenie, nawyk, blok planu, potwierdzenia.
import { esc, ic, CATS, PRI, REMIND, REPEAT, HABIT_FREQ, COLORS, HABIT_ICONS, today } from './util.js';
import { habitDetail } from './views/habits.js';

const fld = (label, html) => `<label class="fld"><span>${label}</span>${html}</label>`;
const fldDiv = (label, html) => `<div class="fld"><span>${label}</span>${html}</div>`;
export const opts = (group, list, val, cls = '') => `<div class="opts" data-g="${group}" role="radiogroup">${list.map(([v, l, c]) => `<button type="button" class="opt ${cls}${String(v) === String(val) ? ' on' : ''}" data-a="opt" data-v="${esc(v)}" role="radio" aria-checked="${String(v) === String(val)}" ${!l ? `aria-label="${esc(v)}"` : ''}>${c ? `<i class="dot" style="--c:${c};${cls.includes('sw') ? 'width:22px;height:22px' : ''}"></i>` : ''}${l}</button>`).join('')}</div>`;
const select = (id, list, val) => `<select class="inp" id="${id}">${list.map(([v, l]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
const catOpts = val => opts('cat', Object.entries(CATS).map(([k, v]) => [k, v[0], v[1]]), val);
const head = (title, extra = '') => `<div class="grab"></div><h3>${title}<span class="row" style="gap:8px">${extra}<button class="ib" data-a="close" aria-label="Zamknij">${ic('x', 18)}</button></span></h3>`;
const buttons = (isEdit, saveLabel) => `<div class="btns">${isEdit ? `<button class="del" data-a="del" aria-label="Usuń">${ic('trash', 20)}</button>` : ''}<button class="prim" data-a="save">${saveLabel || (isEdit ? 'Zapisz zmiany' : 'Dodaj')}</button></div>`;

export function pickForm() {
  const items = [['task', 'list', 'Zadanie', 'Z terminem, priorytetem i kategorią'], ['event', 'cal', 'Wydarzenie', 'Z godziną, miejscem i powtarzaniem'], ['habit', 'target', 'Nawyk', 'Codzienny lub kilka razy w tygodniu'], ['block', 'block', 'Blok w planie dnia', 'Czas na jedną rzecz w „Mój dzień”']];
  return head('Dodaj') + `<div class="pick">${items.map(([k, i, a, b]) => `<button data-a="new" data-v="${k}"><span class="hic" style="--c:var(--acc)">${ic(i, 22)}</span><span><b>${a}</b><span class="mut">${b}</span></span></button>`).join('')}</div>`;
}

export function taskForm(t, defaults) {
  const isEdit = !!t;
  t = t || { title: '', notes: '', date: defaults.date ?? today(), time: '', priority: 2, cat: 'inne', star: false, remind: -1 };
  return head(isEdit ? 'Edytuj zadanie' : 'Nowe zadanie', isEdit && t.date ? `<button class="ib" data-a="ics" aria-label="Dodaj do kalendarza telefonu" title="Dodaj do kalendarza telefonu">${ic('cal', 18)}</button>` : '') +
    fld('Nazwa', `<input class="inp" id="f_title" value="${esc(t.title)}" placeholder="Co trzeba zrobić?" maxlength="300" enterkeyhint="done">`) +
    `<div class="two">${fld('Termin', `<input class="inp" type="date" id="f_date" value="${t.date}">`)}${fld('Godzina', `<input class="inp" type="time" id="f_time" value="${t.time}">`)}</div>` +
    `<div class="opts" style="margin-top:8px">${[['', 'Bez terminu'], [today(), 'Dziś'], ['+1', 'Jutro'], ['+7', 'Za tydzień']].map(([v, l]) => `<button type="button" class="opt" data-a="qdate" data-v="${v}">${l}</button>`).join('')}</div>` +
    fldDiv('Priorytet', opts('pri', [[1, PRI[1][0], PRI[1][1]], [2, PRI[2][0], PRI[2][1]], [3, PRI[3][0], PRI[3][1]]], t.priority)) +
    fldDiv('Kategoria', catOpts(t.cat)) +
    `<div class="two">${fldDiv('Oznaczenie', opts('star', [[0, 'Zwykłe'], [1, '★ Ważne']], t.star ? 1 : 0))}${fld('Przypomnienie', select('f_remind', REMIND, t.remind))}</div>` +
    fld('Opis i notatki', `<textarea class="inp" id="f_notes" placeholder="Szczegóły, linki, kroki" maxlength="5000">${esc(t.notes)}</textarea>`) +
    buttons(isEdit);
}

export function eventForm(e, defaults) {
  const isEdit = !!e;
  e = e || { title: '', date: defaults.date ?? today(), start: defaults.start || '12:00', end: defaults.end || '13:00', cat: 'praca', loc: '', desc: '', repeat: 'none', until: '', remind: 10 };
  return head(isEdit ? 'Edytuj wydarzenie' : 'Nowe wydarzenie', isEdit ? `<button class="ib" data-a="ics" aria-label="Dodaj do kalendarza telefonu" title="Dodaj do kalendarza telefonu">${ic('cal', 18)}</button>` : '') +
    fld('Nazwa', `<input class="inp" id="f_title" value="${esc(e.title)}" placeholder="Np. spotkanie, wizyta" maxlength="300" enterkeyhint="done">`) +
    fld('Data', `<input class="inp" type="date" id="f_date" value="${e.date}">`) +
    `<div class="two">${fld('Początek', `<input class="inp" type="time" id="f_start" value="${e.start}">`)}${fld('Koniec', `<input class="inp" type="time" id="f_end" value="${e.end}">`)}</div>` +
    fldDiv('Kategoria', catOpts(e.cat)) +
    fld('Lokalizacja', `<input class="inp" id="f_loc" value="${esc(e.loc)}" placeholder="Adres lub link" maxlength="300">`) +
    `<div class="two">${fld('Powtarzanie', select('f_repeat', REPEAT, e.repeat))}${fld('Przypomnienie', select('f_remind', REMIND, e.remind))}</div>` +
    `<div id="untilWrap" ${e.repeat === 'none' ? 'hidden' : ''}>${fld('Powtarzaj do (opcjonalnie)', `<input class="inp" type="date" id="f_until" value="${e.until}">`)}</div>` +
    fld('Opis', `<textarea class="inp" id="f_desc" maxlength="5000">${esc(e.desc)}</textarea>`) +
    (isEdit && e.repeat !== 'none' ? '<p class="mut">Zmiany dotyczą całej serii wydarzeń.</p>' : '') +
    `<button class="ghost" data-a="e2plan" style="margin-top:12px" ${isEdit ? '' : 'hidden'}>${ic('block', 18)}Dodaj do planu dnia</button>` +
    buttons(isEdit);
}

export function habitForm(h) {
  const isEdit = !!h;
  h = h || { name: '', goal: '', freq: 'daily', color: '#10b981', icon: 'target' };
  return head(isEdit ? 'Edytuj nawyk' : 'Nowy nawyk') +
    fld('Nawyk', `<input class="inp" id="f_title" value="${esc(h.name)}" placeholder="Np. 10 minut rozciągania" maxlength="120" enterkeyhint="done">`) +
    fld('Cel (opcjonalnie)', `<input class="inp" id="f_goal" value="${esc(h.goal)}" placeholder="Np. 2 litry, 20 stron" maxlength="120">`) +
    fldDiv('Częstotliwość', opts('freq', HABIT_FREQ, h.freq)) +
    fldDiv('Kolor', opts('color', COLORS.map(c => [c, '', c]), h.color, 'sw')) +
    fldDiv('Ikona', `<div class="opts" data-g="icon">${HABIT_ICONS.map(i => `<button type="button" class="opt ico${i === h.icon ? ' on' : ''}" data-a="opt" data-v="${i}" aria-label="${i}">${ic(i, 20)}</button>`).join('')}</div>`) +
    buttons(isEdit);
}

export function habitDetailSheet(h) {
  return head(esc(h.name), `<button class="ib" data-a="eh" data-id="${esc(h.id)}" aria-label="Edytuj nawyk">${ic('pen', 18)}</button>`) +
    `<div style="--c:${h.color}">${habitDetail(h)}</div>`;
}

export function blockForm(b, dayLabel) {
  const isEdit = !!b;
  b = b || { title: '', min: 60, kind: 'task', cat: 'praca' };
  return head(isEdit ? 'Edytuj blok' : 'Nowy blok czasowy') +
    fld('Co robisz w tym czasie?', `<input class="inp" id="f_title" value="${esc(b.title)}" placeholder="Np. Blok skupienia" maxlength="300" enterkeyhint="done">`) +
    fldDiv('Czas trwania', opts('min', [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 godz.'], [90, '1,5 godz.'], [120, '2 godz.'], [180, '3 godz.']], b.min)) +
    fld('Lub dokładnie (minuty)', `<input class="inp" type="number" inputmode="numeric" min="5" max="720" step="5" id="f_min" value="${b.min}">`) +
    fldDiv('Rodzaj', opts('kind', [['task', 'Zadanie'], ['break', 'Przerwa'], ['event', 'Wydarzenie']], b.kind)) +
    fldDiv('Kategoria', catOpts(b.cat)) +
    `<p class="mut">Plan: ${dayLabel}</p>` + buttons(isEdit);
}

export function confirmForm(title, text, okLabel) {
  return head(title) + `<p>${text}</p><div class="btns"><button class="sec" data-a="close">Anuluj</button><button class="prim" data-a="confirm">${okLabel}</button></div>`;
}

export function onboardingForm() {
  return `<div class="grab"></div><h3>Witaj w Plannerze</h3>
    <p class="mut" style="margin-top:0">Wszystko zapisuje się automatycznie na tym telefonie i działa bez internetu.</p>` +
    fld('Jak masz na imię?', `<input class="inp" id="f_title" placeholder="Imię" maxlength="60" autocomplete="given-name" enterkeyhint="done">`) +
    fldDiv('Chcesz zacząć z gotowymi nawykami?', opts('starter', [[1, 'Tak, dodaj propozycje'], [0, 'Nie, dodam własne']], 1)) +
    '<p class="mut">Czytanie, trening, angielski, woda, medytacja i wczesne wstawanie. Możesz je potem zmienić lub usunąć.</p>' +
    '<div class="btns"><button class="prim" data-a="onboard">Zaczynamy</button></div>';
}
