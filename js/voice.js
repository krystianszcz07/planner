// Dodawanie głosem: rozpoznawanie mowy + rozumienie polskich zdań (działa w telefonie, bez serwera AI).
import { today, addDays, weekday, toKey, fromKey, hm, nowMins, pad } from './util.js';

// ---- Rozpoznawanie mowy ----
const SR = self.SpeechRecognition || self.webkitSpeechRecognition;
export const speechSupported = () => !!SR;

// Zwraca obiekt z metodą stop(). Wywołuje onText(tekst, czyKoniec) oraz onError(kod).
export function listen({ onText, onEnd, onError }) {
  const rec = new SR();
  rec.lang = 'pl-PL'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let finalText = '', ended = false;
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
    }
    onText((finalText + ' ' + interim).trim(), false);
  };
  rec.onerror = e => { ended = true; onError?.(e.error || 'error'); };
  rec.onend = () => { if (!ended) { ended = true; onEnd?.(finalText.trim()); } };
  try { rec.start(); } catch (e) { ended = true; onError?.('start'); }
  return { stop: () => { try { rec.stop(); } catch { /* już zatrzymane */ } } };
}

// ---- Słowniki ----
const NUM = { jeden: 1, jedna: 1, jedną: 1, dwa: 2, dwie: 2, trzy: 3, cztery: 4, pięć: 5, sześć: 6, siedem: 7, osiem: 8, dziewięć: 9, dziesięć: 10, pół: 0.5 };
const ORD_BASE = { pierwsz: 1, drug: 2, trzeci: 3, czwart: 4, piąt: 5, szóst: 6, siódm: 7, ósm: 8, dziewiąt: 9, dziesiąt: 10, jedenast: 11, dwunast: 12, trzynast: 13, czternast: 14, piętnast: 15, szesnast: 16, siedemnast: 17, osiemnast: 18, dziewiętnast: 19, dwudziest: 20, trzydziest: 30 };
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DAYS = [['niedziel', 0], ['poniedział', 1], ['wtor', 2], ['środ', 3], ['czwart', 4], ['piąt', 5], ['sobot', 6]];
const CAT_WORDS = {
  praca: ['prac', 'spotkani', 'klient', 'raport', 'mail', 'maila', 'projekt', 'szef', 'biur', 'prezentacj', 'zespoł', 'daily', 'call', 'faktur dla'],
  nauka: ['nauk', 'uczyć', 'uczyc', 'egzamin', 'kurs', 'angielsk', 'lekcj', 'kolokwi', 'studi', 'książk', 'czytać', 'czytanie', 'język'],
  zdrowie: ['lekarz', 'dentyst', 'wizyt', 'aptek', 'lek ', 'leki', 'badani', 'zdrow', 'szczepi', 'fizjo', 'woda', 'wody', 'medyt', 'sen '],
  sport: ['trening', 'siłowni', 'silowni', 'biega', 'basen', 'rower', 'joga', 'jogi', 'mecz', 'ćwicz', 'cwicz', 'spacer', 'fitness'],
  dom: ['sprząt', 'sprzat', 'zakup', 'prani', 'odkurz', 'umyć', 'umyc', 'naczy', 'gotow', 'obiad', 'śmieci', 'smieci', 'napraw', 'okna', 'mieszkani', 'dom'],
  finanse: ['rachun', 'zapłac', 'zaplac', 'przelew', 'faktur', 'podat', 'bank', 'budżet', 'budzet', 'opłat', 'oplat', 'czynsz', 'kredyt', 'pieniąd', 'oszczęd'],
  prywatne: ['mama', 'mamy', 'mamą', 'mamie', 'mamę', 'tata', 'taty', 'tacie', 'tatą', 'urodzin', 'znajom', 'randk', 'przyjaci', 'rodzin', 'babci', 'dziadk', 'brat', 'siostr', 'imprez', 'prezent', 'kino', 'koncert', 'wesel']
};
const EVENT_WORDS = /\b(spotkani\w*|wizyt\w*|wydarzeni\w*|urodzin\w*|lekcj\w*|kurs\w*|mecz\w*|koncert\w*|kino|kina|wesel\w*|imprez\w*|randk\w*|konferencj\w*|lot|samolot\w*|pociąg\w*|egzamin\w*|rozmow\w* kwalifikacyjn\w*|dentyst\w*|lekarz\w*|fryzjer\w*|daily|call\w*|webinar\w*)\b/;

const numVal = w => /^\d+$/.test(w) ? +w : NUM[w];
function ordVal(words) {
  // np. "piętnastego", "dwudziestego pierwszego", "trzydziestej"
  let total = 0;
  for (const w of words.split(' ')) {
    const base = Object.keys(ORD_BASE).find(b => w.startsWith(b));
    if (!base) return null;
    total += ORD_BASE[base];
  }
  return total || null;
}

// Wyrażenia regularne świadome polskich liter (\\b i \\w w JS znają tylko litery ASCII)
const L = '[\\p{L}\\p{N}]';
const B = `(?:(?<!${L})(?=${L})|(?<=${L})(?!${L}))`;
const reCache = new Map();
function U(re) {
  if (reCache.has(re)) return reCache.get(re);
  const r = new RegExp(re.source.replace(/\\b/g, B).replace(/\\w/g, '[\\p{L}\\p{N}_]'), re.flags.replace('g', '') + (re.flags.includes('u') ? '' : 'u'));
  reCache.set(re, r); return r;
}

// ---- Główny parser ----
export function parseSpeech(input) {
  const raw = String(input || '').trim();
  // o = tekst z oryginalną wielkością liter (do tytułu), s = małe litery (do dopasowań); oba mają tę samą długość
  let o = ' ' + raw.replace(/[„”"!?]/g, ' ').replace(/(^|\s)(o|od|do|na|około|godz\.?|godzinie)\s+(\d{1,2})\s*[.:]\s*(\d{2})(?!\d)/gi, '$1$2 $3:$4').replace(/\s+/g, ' ') + ' ';
  let s = o.toLowerCase();
  if (s.length !== o.length) o = s;
  const cut = re => { const m = U(re).exec(s); if (m) { const a = m.index, b = a + m[0].length; s = s.slice(0, a) + ' '.repeat(b - a) + s.slice(b); o = o.slice(0, a) + ' '.repeat(b - a) + o.slice(b); } return m; };
  const t = today();
  const out = { type: null, title: '', date: '', time: '', end: '', priority: 2, star: false, cat: '', remind: -1, repeat: 'none', freq: '', raw };

  // Typ wskazany wprost
  if (cut(/^\s*(dodaj\s+)?(nowy\s+)?nawyk(i)?\b:?/)) out.type = 'habit';
  else if (cut(/^\s*(dodaj\s+)?(nowe\s+)?(wydarzenie|do kalendarza)\b:?/)) out.type = 'event';
  else if (cut(/^\s*(dodaj\s+)?(nowe\s+)?zadanie\b:?/)) out.type = 'task';
  cut(/^\s*(dodaj|zapisz|zanotuj|wpisz)\b/);

  // Przypomnienie
  let m;
  if ((m = cut(/\b(i\s+)?przypomnij(\s+mi)?(\s+(?:o\s+tym\s+)?(\d+|pół|jedną|jeden|dwie|dwa|kwadrans)?\s*(minut\w*|godzin\w*|dzień|kwadrans)\s+wcześniej)?(\s+(żeby|że|o|aby))?\b/))) {
    out.remind = 0;
    if (m[3]) {
      const n = m[4] === 'kwadrans' || m[5] === 'kwadrans' ? 15 : (numVal(m[4]) ?? 1);
      out.remind = /godzin/.test(m[5]) ? Math.round(n * 60) : m[5] === 'dzień' ? 1440 : m[5] === 'kwadrans' ? 15 : n;
    }
  }
  if ((m = cut(/\b(\d+|pół|jedną|jeden|dwie|dwa|kwadrans)?\s*(minut\w*|godzin\w*|dzień|kwadrans)\s+wcześniej\b/))) {
    const n = m[2] === 'kwadrans' || m[1] === 'kwadrans' ? 15 : (numVal(m[1]) ?? 1);
    out.remind = /godzin/.test(m[2]) ? Math.round(n * 60) : m[2] === 'dzień' ? 1440 : m[2] === 'kwadrans' ? 15 : n;
  }

  // Priorytet
  if (cut(/\b(to\s+)?(jest\s+)?(bardzo\s+)?(pilne|pilnie|ważne|najważniejsze|priorytet\s+wysoki|wysoki\s+priorytet|z\s+wysokim\s+priorytetem)\b/)) { out.priority = 3; out.star = true; }
  else if (cut(/\b(niski\s+priorytet|priorytet\s+niski|z\s+niskim\s+priorytetem|mało\s+ważne|nieważne)\b/)) out.priority = 1;
  else if (cut(/\b(średni\s+priorytet|priorytet\s+średni)\b/)) out.priority = 2;

  // Powtarzanie / częstotliwość
  if (cut(/\b(codziennie|każdego\s+dnia|co\s+dzień|co\s+dziennie)\b/)) { out.repeat = 'daily'; out.freq = 'daily'; }
  else if (cut(/\b(w\s+dni\s+robocze|od\s+poniedziałku\s+do\s+piątku|w\s+dni\s+powszednie)\b/)) { out.repeat = 'weekdays'; out.freq = 'weekdays'; }
  else if ((m = cut(/\b(\d|raz|dwa|trzy|cztery|pięć)\s+(razy?\s+)?w\s+tygodniu\b/))) { const n = m[1] === 'raz' ? 1 : numVal(m[1]); out.freq = n >= 5 ? 'x5' : n >= 4 ? 'x4' : n >= 2 ? 'x3' : 'x1'; }
  else if (cut(/\b(co\s+miesiąc|każdego\s+miesiąca|raz\s+w\s+miesiącu)\b/)) out.repeat = 'monthly';
  else if ((m = cut(/\b(co\s+tydzień|w\s+każdy|w\s+każdą|we\s+każdy|każdego|każdej)\s+(poniedziałek|wtorek|środę|czwartek|piątek|sobotę|niedzielę|poniedziałku|wtorku|środy|czwartku|piątku|soboty|niedzieli)?\b/))) {
    out.repeat = 'weekly'; out.freq = 'x1';
    if (m[2]) { const d = DAYS.find(([p]) => m[2].startsWith(p))[1]; let n = 0; while (weekday(addDays(t, n)) !== d) n++; out.date = addDays(t, n); }
  } else if (cut(/\bco\s+tydzień\b/)) { out.repeat = 'weekly'; out.freq = 'x1'; }

  // Data
  if (cut(/\b(na\s+|do\s+)?(dziś|dzisiaj|dzisiejszego\s+dnia|końca\s+dnia)\b/)) out.date = t;
  else if (cut(/\bpojutrze\b/)) out.date = addDays(t, 2);
  else if (cut(/\b(na\s+|do\s+)?(jutro|jutra)\b/)) out.date = addDays(t, 1);
  else if ((m = cut(/\bza\s+(?:(\d+|jeden|dwa|dwie|trzy|cztery|pięć|sześć|siedem)\s+(dni|dzień|tygodni\w*|tydzień|miesi\w*)|(tydzień|miesiąc))\b/))) {
    const n = m[3] ? 1 : numVal(m[1]) || 1, unit = m[3] === 'tydzień' ? 'tydz' : m[3] === 'miesiąc' ? 'mies' : (m[2] || 'dni');
    if (unit.startsWith('tydz') || unit.startsWith('tygod')) out.date = addDays(t, 7 * n);
    else if (unit.startsWith('mies')) { const d = fromKey(t); d.setMonth(d.getMonth() + n); out.date = toKey(d); }
    else out.date = addDays(t, n);
  }
  else if ((m = cut(/\b(w|we|na|do|przed)\s+(przyszł\w+|najbliższ\w+|ten|tę|następn\w+)?\s*(poniedziałek|poniedziałku|wtorek|wtorku|środę|środa|środy|czwartek|czwartku|piątek|piątku|sobotę|sobota|soboty|niedzielę|niedziela|niedzieli)\b/))) {
    const d = DAYS.find(([p]) => m[3].startsWith(p))[1];
    let n = 1; while (weekday(addDays(t, n)) !== d) n++;
    // „w przyszły piątek” = piątek w przyszłym tygodniu (tydzień od poniedziałku)
    if (m[2] && /przyszł|następn/.test(m[2]) && n < 7 - ((weekday(t) + 6) % 7)) n += 7;
    out.date = addDays(t, n);
  }
  else if ((m = cut(new RegExp(`\\b(\\d{1,2}|(?:[a-ząćęłńóśźż]+\\s)?[a-ząćęłńóśźż]+?(?:ego|ej))\\s+(${MONTHS.join('|')})(\\s+\\d{4})?\\b`)))) {
    const day = /^\d+$/.test(m[1]) ? +m[1] : ordVal(m[1]);
    if (day) { const mo = MONTHS.indexOf(m[2]); let y = m[3] ? +m[3] : fromKey(t).getFullYear(); let k = `${y}-${pad(mo + 1)}-${pad(day)}`; if (!m[3] && k < t) k = `${y + 1}-${pad(mo + 1)}-${pad(day)}`; out.date = k; }
  }
  else if ((m = cut(/\b(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?\b/))) {
    const y0 = fromKey(t).getFullYear(); let y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : y0;
    let k = `${y}-${pad(+m[2])}-${pad(+m[1])}`; if (!m[3] && k < t) k = `${y + 1}-${pad(+m[2])}-${pad(+m[1])}`;
    if (+m[2] <= 12 && +m[1] <= 31) out.date = k;
  }

  // Godzina
  const hourWord = w => {
    if (!w) return null;
    if (/^\d{1,2}(:\d{2})?$/.test(w)) return w;
    const v = ordVal(w); return v && v <= 24 ? String(v) : null;
  };
  const toTime = (h, mm, part) => {
    let H = parseInt(h, 10), M = mm ? parseInt(mm, 10) : 0;
    if (String(h).includes(':')) { [H, M] = String(h).split(':').map(Number); }
    if (part && /wiecz|po\s*połud|popołud|w\s*nocy/.test(part) && H < 12) H += 12;
    if (!part && H >= 1 && H <= 6) H += 12; // „o 3” najpewniej 15:00
    if (H > 23 || M > 59) return '';
    return `${pad(H)}:${pad(M)}`;
  };
  const HW = '(\\d{1,2}(?::\\d{2})?|[a-ząćęłńóśźż]+(?:ej)(?:\\s+[a-ząćęłńóśźż]+ej)?)';
  const PART = '(?:\\s+(rano|wieczorem|wieczór|po\\s+południu|popołudniu|w\\s+nocy))?';
  if ((m = cut(new RegExp(`\\bod\\s+(?:godziny\\s+)?${HW}(?:\\s+(\\d{2}))?${PART}\\s+do\\s+${HW}(?:\\s+(\\d{2}))?${PART}`)))) {
    const a = hourWord(m[1]), b = hourWord(m[4]);
    if (a && b) { out.time = toTime(a, m[2], m[3] || m[6]); out.end = toTime(b, m[5], m[6] || m[3]); if (out.end && out.time && out.end <= out.time) out.end = toTime(String(parseInt(b, 10) + 12), m[5], 'x'); }
  }
  if (!out.time) {
    const re0 = new RegExp(`\\b(?:o|na|około|ok\\.?)\\s+(?:godzinie\\s+|godz\\.?\\s+)?${HW}(?:\\s+(\\d{2}))?${PART}`);
    const re = new RegExp(U(re0).source, 'gu');
    for (const mm of s.matchAll(re)) { const a = hourWord(mm[1]); if (a) { out.time = toTime(a, mm[2], mm[3]); const st = mm.index, en = st + mm[0].length; s = s.slice(0, st) + ' '.repeat(en - st) + s.slice(en); o = o.slice(0, st) + ' '.repeat(en - st) + o.slice(en); break; } }
  }
  if (!out.time && cut(/\bw\s+południe\b/)) out.time = '12:00';
  if (!out.time && (m = cut(/\bza\s+(\d+|pół|jedną|godzinę|kwadrans)\s*(minut\w*|godzin\w*)?\b/))) {
    const n = m[1] === 'godzinę' ? 60 : m[1] === 'kwadrans' ? 15 : m[1] === 'pół' ? 30 : (/godzin/.test(m[2] || '') ? numVal(m[1]) * 60 : numVal(m[1]));
    const total = nowMins() + (n || 0); out.time = hm(Math.min(total, 23 * 60 + 59)); if (!out.date) out.date = total >= 1440 ? addDays(t, 1) : t; if (out.remind < 0) out.remind = 0;
  }
  if ((m = cut(/\b(rano|z\s+rana|wieczorem|wieczór|po\s+południu|popołudniu)\b/)) && !out.time) out.time = /ran/.test(m[1]) ? '09:00' : /wiecz/.test(m[1]) ? '19:00' : '15:00';
  if ((m = cut(/\bprzez\s+(\d+|pół|jedną|dwie|dwa|trzy|godzinę)\s*(minut\w*|godzin\w*)?\b/)) && out.time && !out.end) {
    const n = m[1] === 'godzinę' ? 60 : /godzin/.test(m[2] || '') ? (numVal(m[1]) || 1) * 60 : numVal(m[1]) || 60;
    out.end = hm(Math.min(mins(out.time) + n, 23 * 60 + 59));
  }

  // Kategoria (po słowach kluczowych w całym zdaniu)
  const low = ' ' + raw.toLowerCase() + ' ';
  for (const [c, words] of Object.entries(CAT_WORDS)) if (words.some(w => low.includes(w))) { out.cat = c; break; }

  // Typ automatycznie
  if (!out.type) {
    if (out.freq && !out.time && !out.date && !U(EVENT_WORDS).test(low)) out.type = 'habit';
    else if (U(EVENT_WORDS).test(low) && (out.time || out.date) || out.end) out.type = 'event';
    else if (out.repeat !== 'none' && out.time) out.type = 'event';
    else out.type = 'task';
  }

  // Tytuł: usuń słowa-wypełniacze i luźne przyimki na brzegach
  let title = o.replace(/\s+/g, ' ').trim()
    .replace(/^(proszę\s+)?(muszę|trzeba|mam|chcę|powinienem|powinnam|należy|żeby|aby|że|o)\s+/i, '')
    .replace(/\s+(w kalendarzu|do kalendarza|do listy|na liście)$/i, '');
  for (let i = 0; i < 3; i++) title = title.replace(/^(i|o|w|we|na|do|od|z|że|żeby|to|,|-)\s+/i, '').replace(/\s+(i|o|w|we|na|do|od|z|że|żeby|to|jest|,|-)$/i, '').replace(/[,.;:\s-]+$/, '').trim();
  out.title = title ? title[0].toUpperCase() + title.slice(1) : '';

  if (out.type === 'event') {
    if (!out.date) out.date = t;
    if (!out.time) out.time = '09:00';
    if (!out.end) out.end = hm(Math.min(mins(out.time) + 60, 23 * 60 + 59));
    if (out.remind < 0) out.remind = 10;
  }
  if (out.type === 'task' && (out.time || out.remind >= 0) && !out.date) out.date = t;
  if (out.type === 'habit' && !out.freq) out.freq = 'daily';
  if (!out.cat) out.cat = out.type === 'event' ? 'praca' : 'inne';
  return out;
}

function mins(h) { return h ? (+h.slice(0, 2)) * 60 + (+h.slice(3, 5)) : 0; }
