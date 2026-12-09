ZNAK NA CZAS
Quiz wiedzy o 60 znakach drogowych ze zdjęcia znaki.jpg.

URUCHOMIENIE
Wymagany Node.js. Aplikacja nie wymaga instalowania paczek do działania.
W folderze projektu uruchom:
  npm start
Następnie otwórz:
  http://localhost:3000
Serwer zakończysz klawiszami Ctrl+C.

ZASADY
- Test na czas: 15 sekund na pytanie, 4 możliwe odpowiedzi.
- Poprawna odpowiedź: 100 pkt + premia 0–100 pkt za szybkość.
- Premia = zaokrąglenie(100 * (1 - czas odpowiedzi / 15 sekund)).
- Przykład: poprawna odpowiedź w 3 sekundy to 180 pkt.
- Błąd lub brak odpowiedzi w terminie: 0 pkt.
- Tryb nauki: bez limitu czasu, 100 pkt za poprawną odpowiedź.
- Pytania nie powtarzają się w jednej rundzie.
- Wybierz 10, 20 lub wszystkie pytania oraz kategorię znaków.
  Jeśli kategoria ma mniej znaków niż wybrana liczba pytań,
  runda obejmie wszystkie znaki z tej kategorii.
- Po rundzie możesz powtórzyć błędy w trybie nauki.
- Klawisze 1–4 wybierają odpowiedź, Enter przechodzi dalej.

ODZNAKI I ANIMACJE
- Brązowy odkrywca: co najmniej 50% poprawnych odpowiedzi.
- Srebrny tropiciel: co najmniej 70% poprawnych odpowiedzi.
- Złoty znawca: co najmniej 90% poprawnych odpowiedzi.
- Mistrz znaków: komplet poprawnych odpowiedzi.
- Nagrody zależą od dokładnej poprawności, a nie od zaokrąglonego procentu.
- Seria poprawnych odpowiedzi jest pokazywana podczas rundy i w podsumowaniu.
- Animacje nie blokują następnego pytania ani nie zmieniają punktacji.
- Ustawienie systemowe „ogranicz ruch” wyłącza efekty cząsteczkowe i ruch.
- Odznaki zapisują się z wynikami; kolekcja pełnych rund nie obejmuje powtórek.

WYNIKI I DANE
Ostatnie 100 ukończonych rund przechowuje localStorage przeglądarki.
Wyniki są lokalne dla przeglądarki i adresu aplikacji.
Przeglądarka prywatna lub wyczyszczenie danych może usunąć historię.
Zmiana karty nie zatrzymuje czasu w teście.
Pominięte pytania liczą się jako 15 s do średniego czasu odpowiedzi.
Znaki są lokalnymi grafikami wektorowymi SVG, czytelnymi także po powiększeniu.
Zdjęcie wyznacza zestaw znaków i jest dostępne w podglądzie materiału źródłowego.
Autorstwo, źródła i licencje grafik: assets/signs/sources.html oraz SOURCES-*.txt.
Aplikacja działa lokalnie; internet jest opcjonalny do pobrania fontów.
Uruchamiaj aplikację przez lokalny serwer: npm start.

TESTY
  npm install
  npm test
Testy używają Playwright i Microsoft Edge na Windows.
Na innych systemach zainstaluj Chromium poleceniem:
  npx playwright install chromium

GOOGLE ANALYTICS 4 — STATYSTYKI ODWIEDZIN
1. Utwórz bezpłatną usługę Google Analytics 4 na https://analytics.google.com/.
2. Dodaj strumień danych „Sieć” dla https://oosebossoo.github.io/znaki-na-czas/.
3. Skopiuj identyfikator pomiaru G-… z Administracja → Strumienie danych.
4. W analytics-config.js ustaw measurementId na ten identyfikator.
   Dodaj do allowedHosts dokładny host, jeśli używasz własnej domeny.
   Identyfikator G-… jest publicznym identyfikatorem tagu, a nie hasłem/API secret.
5. Zalecane: wyłącz Pomiar zaawansowany w strumieniu, jeśli chcesz zbierać
   tylko odsłony i zdarzenia opisane poniżej, zamiast dodatkowych zdarzeń Google.
6. Opublikuj zmianę na GitHub Pages. Otwórz stronę i wybierz zgodę na statystyki.
   Zweryfikuj dane w Google Analytics → Raporty → Czas rzeczywisty.
   Statystyki mogą pojawić się z opóźnieniem; blokery reklam mogą blokować tag.

Do chwili ustawienia prawidłowego G-… pomiar jest wyłączony i nie ma bannera.
Pomiar działa wyłącznie na hostach wymienionych w allowedHosts; lokalne testy
i podglądy nie zasilają produkcyjnych statystyk.
Google Analytics jest ładowane dopiero po dobrowolnej zgodzie (basic consent mode).
Odmowa nie ogranicza quizu. W stopce można ponownie otworzyć wybór zgody.
Wybór jest pamiętany maksymalnie 180 dni, pliki cookie mają ważność 30 dni.

Zdarzenia:
- page_view — raz na otwarcie dokumentu, po zgodzie; pytania i zakładki
  aplikacji nie generują dodatkowych odsłon.
- quiz_start / quiz_complete — tryb, kategoria, liczba pytań i powtórka.
Nie przekazujemy odpowiedzi, wyników punktowych ani lokalnej historii.
Zdarzenia sprzed zgody są pomijane, bez odtwarzania ich po jej udzieleniu.
Raporty obejmują osoby, które zgodziły się na pomiar, a nie wszystkie wejścia.
Liczba odsłon, sesji i użytkowników w GA4 to różne metryki.
Tekst dla odwiedzających: privacy.html.

Dokumentacja:
https://support.google.com/analytics/answer/12270356?hl=pl
https://developers.google.com/tag-platform/security/concepts/consent-mode
https://developers.google.com/analytics/devguides/collection/ga4/views

WIDOCZNOŚĆ W GOOGLE — SEARCH CONSOLE
Strona zawiera opis i nagłówek w początkowym HTML, tytuł z nazwą „Znak na czas”,
kanoniczny adres, podstawowe dane strukturalne oraz mapę witryny sitemap.xml.

1. Otwórz https://search.google.com/search-console/ i dodaj usługę „Prefiks adresu URL”.
2. Wpisz dokładnie https://oosebossoo.github.io/znaki-na-czas/.
3. Wybierz weryfikację „Tag HTML”. Wklej dostarczony przez Google element
   meta name="google-site-verification" do head w index.html i opublikuj zmianę.
   Token otrzymuje się z własnego konta; nie zastępuje go identyfikator Analytics G-….
4. Po udanej weryfikacji zgłoś mapę witryny:
   https://oosebossoo.github.io/znaki-na-czas/sitemap.xml
5. W „Sprawdzanie adresu URL” sprawdź stronę główną i wybierz „Poproś o zindeksowanie”.

robots.txt musi znajdować się w katalogu głównym hosta, czyli pod
https://oosebossoo.github.io/robots.txt, a nie w podfolderze projektu.
Brak robots.txt z odpowiedzią 404 sam w sobie nie blokuje Google.
Dodanie mapy witryny i prośba o indeksowanie nie gwarantują pozycji ani terminu
pojawienia się w wynikach. Stan indeksowania sprawdzaj w Search Console.
Przy zmianie domeny aktualizuj canonical, og:url, dane strukturalne i sitemap.xml.

https://support.google.com/webmasters/answer/9008080?hl=pl
https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl
