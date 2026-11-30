// Ekran „Statystyki”.
import { state } from '../store.js';
import { esc, cat, today, addDays, fromKey, WD, WD_LONG, weekday, plural } from '../util.js';
import { dayStats, habitRate } from '../model.js';
import { seg } from '../components.js';
import { habitsSorted } from './habits.js';

export function renderStats(S) {
  const n = S.st === 'w' ? 7 : 30, t = today(), ks = [];
  for (let i = n - 1; i >= 0; i--) ks.push(addDays(t, -i));
  const ds = ks.map(dayStats);
  const done = ds.reduce((s, a) => s + a.completed, 0), pl = ds.reduce((s, a) => s + a.planned, 0), pd = ds.reduce((s, a) => s + a.done, 0);
  // najproduktywniejszy dzień tygodnia: średnia liczba wykonanych zadań (ostatnie 8 tygodni)
  const byW = Array(7).fill(0), cW = Array(7).fill(0);
  for (let i = 0; i < 56; i++) { const k = addDays(t, -i), w = weekday(k); byW[w] += dayStats(k).completed; cW[w]++; }
  const avg = byW.map((v, i) => cW[i] ? v / cW[i] : 0), mx = Math.max(...avg), bi = avg.indexOf(mx);
  const hl = habitsSorted(), ha = hl.length ? Math.round(hl.reduce((s, h) => s + habitRate(h, n), 0) / hl.length * 100) : null;
  const cc = {}; state.tasks.filter(x => x.done && x.doneAt && x.doneAt >= ks[0]).forEach(x => cc[x.cat] = (cc[x.cat] || 0) + 1);
  const cm = Math.max(1, ...Object.values(cc));
  const top = Math.max(1, ...ds.map(d => Math.max(d.planned, d.completed)));
  // porównanie z poprzednim okresem
  let prev = 0; for (let i = n; i < 2 * n; i++) prev += dayStats(addDays(t, -i)).completed;
  const delta = done - prev;
  const allDone = state.tasks.filter(x => x.done).length;

  return `<header class="hd"><div><div class="dt">Statystyki</div><h1>${S.st === 'w' ? 'Ostatnie 7 dni' : 'Ostatnie 30 dni'}</h1></div></header>
  ${seg('st', [['w', 'Tydzień'], ['m', 'Miesiąc']], S.st)}
  <div class="tiles">
    <div class="tile"><div class="big">${done}</div><div class="mut">${plural(done, 'wykonane zadanie', 'wykonane zadania', 'wykonanych zadań')}${prev || done ? ` · ${delta >= 0 ? '+' : ''}${delta} vs poprzedni okres` : ''}</div></div>
    <div class="tile"><div class="big">${pl ? Math.round(pd / pl * 100) + '%' : '–'}</div><div class="mut">realizacji planu (${pd} z ${pl})</div></div>
    <div class="tile"><div class="big" style="font-size:22px;padding:5px 0 3px">${mx ? WD_LONG[bi] : '–'}</div><div class="mut">najproduktywniejszy dzień tygodnia</div></div>
    <div class="tile"><div class="big">${ha === null ? '–' : ha + '%'}</div><div class="mut">skuteczność nawyków</div></div></div>
  <h2>Postęp dzień po dniu</h2>
  <div class="card" style="margin-top:6px"><div class="mut">Szare: zaplanowane na dany dzień · kolor: wykonane tego dnia</div>
    <div class="bars" style="gap:${n > 7 ? 2 : 8}px">${ks.map((k, i) => `<div title="${k}: ${ds[i].completed} wykonanych, ${ds[i].planned} zaplanowanych"><i style="height:calc((100% - 22px) * ${Math.max(ds[i].planned, ds[i].completed) / top})"><u style="height:${Math.max(ds[i].planned, ds[i].completed) ? ds[i].completed / Math.max(ds[i].planned, ds[i].completed) * 100 : 0}%"></u></i><small>${n === 7 ? WD[weekday(k)] : (i % 5 === 4 || k === t ? fromKey(k).getDate() : '')}</small></div>`).join('')}</div></div>
  ${hl.length ? `<h2>Nawyki</h2><div class="card" style="margin-top:6px">${hl.map(h => { const r = Math.round(habitRate(h, n) * 100); return `<div class="hr" style="--c:${h.color}"><span>${esc(h.name)}</span><div class="tr"><i style="width:${r}%"></i></div><b>${r}%</b></div>`; }).join('')}</div>` : ''}
  <h2>Wykonane według kategorii</h2><div class="card" style="margin-top:6px">${Object.entries(cc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="hr" style="--c:${cat(k)[1]}"><span>${cat(k)[0]}</span><div class="tr"><i style="width:${v / cm * 100}%"></i></div><b>${v}</b></div>`).join('') || '<p class="mut">Brak wykonanych zadań w tym okresie.</p>'}</div>
  <p class="mut" style="margin-top:16px">Od początku: ${allDone} ${plural(allDone, 'wykonane zadanie', 'wykonane zadania', 'wykonanych zadań')}.</p>`;
}
