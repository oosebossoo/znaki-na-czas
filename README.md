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
