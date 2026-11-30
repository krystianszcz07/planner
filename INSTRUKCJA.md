# Planner: instrukcja

Planner to Twoja osobista aplikacja do zadań, kalendarza, planu dnia, nawyków i statystyk. To zwykłe pliki strony internetowej (PWA). Nie potrzebujesz serwera ani programowania. Wystarczy raz wrzucić je na darmowy hosting, a potem dodać aplikację do ekranu początkowego iPhone'a.

## 1. Opublikuj aplikację (jednorazowo, około 3 minuty)

Użyjemy Netlify Drop. To darmowy hosting: wrzucasz plik i dostajesz adres https.

**Z komputera (najprościej):**
1. Otwórz https://app.netlify.com/drop w Chrome lub Edge.
2. Przeciągnij plik `planner.zip` (albo rozpakowany folder `planner`) na pole „Drag and drop”.
3. Po chwili dostaniesz adres w stylu `https://nazwa-123.netlify.app`.
4. Kliknij **Claim / Zaloguj się** i załóż darmowe konto (np. przez Google). Bez tego strona zostanie zabezpieczona tymczasowym hasłem.
5. Opcjonalnie: w ustawieniach projektu (Project configuration → Change project name) zmień nazwę, np. na `planner-krystian`. Adres będzie wtedy `https://planner-krystian.netlify.app`.

**Tylko z iPhone'a:**
1. Zapisz `planner.zip` w aplikacji Pliki (przytrzymaj załącznik → „Zapisz w Plikach”).
2. Otwórz https://app.netlify.com/drop w Safari, stuknij pole uploadu i wybierz `planner.zip` z Plików.
3. Dalej tak samo jak wyżej: zaloguj się i przejmij stronę (Claim).

## 2. Dodaj do ekranu początkowego iPhone'a

1. Otwórz swój adres `https://….netlify.app` w **Safari**.
2. Stuknij **Udostępnij** (kwadrat ze strzałką w górę).
3. Przewiń w dół i wybierz **Do ekranu początkowego** → **Dodaj**.
4. Uruchamiaj Plannera z ikony. Działa na pełnym ekranie, jak zwykła aplikacja, także bez internetu.

Na Androidzie: otwórz adres w Chrome → menu ⋮ → **Zainstaluj aplikację** (albo przycisk „Zainstaluj” w Ustawieniach Plannera).

## 3. Twoje dane

- Wszystko zapisuje się automatycznie w pamięci telefonu (IndexedDB) po każdej zmianie. Nic nie trafia na żaden serwer.
- Dane z ikony na ekranie początkowym i z karty w Safari to **osobne** schowki. Używaj aplikacji z ikony.
- **Rób kopię zapasową** co jakiś czas: Ustawienia (koło zębate na ekranie Dzisiaj) → Eksportuj dane. Plik JSON zapisz w Plikach lub na iCloud Drive.
- Przywracanie albo przeniesienie na nowy telefon: Ustawienia → Importuj z pliku.
- Uwaga dla iPhone'a: jeśli usuniesz ikonę aplikacji, iOS usuwa też jej dane. Najpierw zrób eksport.

## 4. Przypomnienia

- Po włączeniu w Ustawieniach aplikacja pokazuje powiadomienia o ustawionej porze, gdy jest otwarta albo niedawno używana. Na iPhonie działa to tylko w wersji dodanej do ekranu początkowego (iOS 16.4 lub nowszy).
- Przypomnienia przy całkowicie zamkniętej aplikacji wymagałyby serwera push, więc ich tu nie ma. Zamiast tego: w zadaniu z terminem albo w wydarzeniu stuknij ikonę kalendarza u góry formularza („Dodaj do kalendarza telefonu”). Kalendarz systemowy przypomni Ci niezawodnie.

## 5. Jak korzystać (skrót)

- **+** (pomarańczowy przycisk): dodaj zadanie, wydarzenie, nawyk albo blok w planie dnia.
- **Dodawanie głosem**: w menu **+** wybierz „Powiedz, co dodać” albo przytrzymaj przycisk **+**. Powiedz np. „Jutro o 15 zadzwonić do mamy”, „Spotkanie z klientem w czwartek od 10 do 11”, „Nowy nawyk picie wody codziennie” albo „Zapłacić rachunek do piątku, to pilne”. Aplikacja sama rozpozna, czy to zadanie, wydarzenie czy nawyk, oraz datę, godzinę, kategorię i priorytet. Pokaże podgląd: stuknij **Dodaj** albo **Szczegóły**, żeby coś poprawić. Jeśli w trybie aplikacji iPhone nie pozwoli na mikrofon, stuknij w pole tekstowe i użyj mikrofonu na klawiaturze, a efekt będzie ten sam.
- **Odhaczanie**: stuknij kółko przy zadaniu. Pod spodem pojawi się „Cofnij”.
- **Mój dzień** (z ekranu Dzisiaj): wstaw zadania z danego dnia, dodaj bloki i przerwy, przeciągaj za uchwyt ⋮⋮. Godziny przeliczają się same od godziny startu. Wieczorem pojawia się karta „Zaplanuj jutro”.
- **Kalendarz**: dzień, tydzień i miesiąc. Podwójne stuknięcie w pustą godzinę dodaje wydarzenie o tej porze.
- **Nawyki**: duże kółko odhacza dziś, małe kwadraty to ostatnie 7 dni. Stuknij nazwę, żeby zobaczyć statystyki i historię.

## 6. Aktualizacja aplikacji

Gdy dostaniesz nową wersję: w panelu Netlify otwórz projekt → **Deploys** → przeciągnij nowy folder lub plik zip na pole „Production deploys”. Adres zostaje ten sam, a dane w telefonie nie znikną. Aplikacja pobierze nową wersję przy kolejnym uruchomieniu.

## Dla ciekawych: budowa projektu

```
index.html          strona startowa
manifest.json       instalacja na ekranie głównym (nazwa, ikony, kolory)
sw.js               Service Worker: działanie offline, kliknięcia w powiadomienia
css/app.css         wygląd (jasny i ciemny motyw)
icons/              ikony aplikacji
js/app.js           główny moduł: nawigacja, formularze, obsługa zdarzeń
js/store.js         zapis danych (IndexedDB), walidacja, kopia zapasowa
js/model.js         logika: zadania, wydarzenia cykliczne, serie nawyków, statystyki
js/notify.js        przypomnienia i eksport do kalendarza (.ics)
js/forms.js         formularze
js/views/*.js       ekrany: Dzisiaj, Zadania, Kalendarz, Mój dzień, Nawyki, Statystyki, Ustawienia
```

Czysty JavaScript (moduły ES), bez bibliotek i bez kroku budowania. Przy zmianach w plikach podnieś numer `VERSION` w `sw.js`, żeby telefony pobrały nową wersję. Lokalny podgląd na komputerze: w folderze uruchom `python3 -m http.server` i otwórz http://localhost:8000.
