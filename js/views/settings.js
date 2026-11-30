// Ekran „Ustawienia”: imię, motyw, przypomnienia, kopia zapasowa, instalacja.
import { state } from '../store.js';
import { esc, ic, fmt } from '../util.js';
import { seg } from '../components.js';
import { notifySupport } from '../notify.js';

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function renderSettings(S, ctx) {
  const st = state.settings, ns = notifySupport();
  const lb = st.lastBackup ? fmt(new Date(st.lastBackup), { day: 'numeric', month: 'long', year: 'numeric' }) : 'nigdy';
  const counts = `${state.tasks.length} zadań · ${state.events.length} wydarzeń · ${state.habits.length} nawyków`;
  let notifText;
  if (ns === 'ok') notifText = st.notify ? 'Włączone. Przypomnienia pojawią się, gdy aplikacja jest otwarta lub działa w tle.' : 'Wyłączone.';
  else if (ns === 'denied') notifText = 'Zablokowane w ustawieniach telefonu. Włącz je w Ustawieniach systemu dla tej aplikacji.';
  else if (ns === 'ios-install') notifText = 'Na iPhonie powiadomienia działają po dodaniu aplikacji do ekranu początkowego (iOS 16.4 lub nowszy).';
  else notifText = 'Ta przeglądarka nie obsługuje powiadomień.';

  return `<button class="bk" data-a="tab" data-v="today">${ic('cl', 20, 2.2)}Dzisiaj</button>
  <header class="hd" style="padding-top:0"><div><h1>Ustawienia</h1></div></header>
  <h2>Ty</h2>
  <div class="card" style="margin-top:6px"><label class="fld" style="margin-top:0"><span>Jak mam się do Ciebie zwracać?</span><input class="inp" id="s_name" value="${esc(st.name)}" placeholder="Imię" autocomplete="given-name"></label></div>
  <h2>Wygląd</h2>
  ${seg('theme-set', [['auto', 'Automatyczny'], ['light', 'Jasny'], ['dark', 'Ciemny']], st.theme)}
  <h2>Przypomnienia</h2>
  <div class="card" style="margin-top:6px">
    <div class="row"><div class="sp"><b>Powiadomienia</b><div class="mut">${notifText}</div></div>${ns === 'ok' ? `<button class="tog${st.notify ? ' on' : ''}" data-a="notify" role="switch" aria-checked="${st.notify}" aria-label="Powiadomienia"></button>` : ''}</div>
    ${ns === 'ok' && st.notify ? `<button class="ghost" style="margin-top:12px" data-a="ntest">${ic('bell', 18)}Wyślij powiadomienie testowe</button>` : ''}
    <div class="hint">Najpewniejsze przypomnienie przy zamkniętej aplikacji: otwórz wydarzenie lub zadanie z godziną i wybierz „Dodaj do kalendarza telefonu”. Kalendarz systemowy przypomni Ci zawsze, bez serwera.</div></div>
  <h2>Kopia zapasowa</h2>
  <div class="card tight">
    <button class="set" data-a="export"><span class="sic">${ic('down', 18)}</span><span class="sp"><b>Eksportuj dane</b><span class="mut">Plik JSON · ostatnia kopia: ${lb}</span></span></button>
    <label class="set" style="cursor:pointer"><span class="sic">${ic('up', 18)}</span><span class="sp"><b>Importuj z pliku</b><span class="mut">Zastępuje obecne dane danymi z kopii</span></span><input type="file" id="importFile" accept="application/json,.json" hidden></label>
    <button class="set" data-a="wipe"><span class="sic" style="color:var(--acc)">${ic('trash', 18)}</span><span class="sp"><b style="color:var(--acc)">Usuń wszystkie dane</b><span class="mut">${counts}</span></span></button></div>
  <h2>Instalacja</h2>
  <div class="card" style="margin-top:6px">${isStandalone() ? '<b>Aplikacja jest zainstalowana.</b><div class="mut">Działa także bez internetu.</div>'
    : ctx.canInstall ? `<button class="prim" style="width:100%" data-a="install">${ic('install', 18)} Zainstaluj aplikację</button>`
    : isIOS() ? `<b>Dodaj do ekranu początkowego</b><div class="mut">W Safari stuknij ${ic('share', 15)} „Udostępnij”, przewiń w dół i wybierz „Do ekranu początkowego”.</div>`
    : '<b>Dodaj do ekranu głównego</b><div class="mut">W menu przeglądarki (⋮) wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.</div>'}</div>
  <p class="mut" style="margin-top:20px">Planner · wersja ${ctx.version}. Dane są zapisywane automatycznie tylko na tym urządzeniu. Rób co jakiś czas kopię zapasową.</p>`;
}
