# CPQ-Karte, Phase 2: Oberfläche mit vier Schritten

Stand: 03.12.2026. Betrifft nur den Test-Account 149288845. Die Karte
schreibt nicht nach HubSpot und liest keine Daten des Deals.

## Was sich geändert hat

| Was | Wert |
|---|---|
| Build | 7, erfolgreich, ausgeliefert (Build 2 bis 6 waren frühere Fassungen der Oberfläche) |
| Karte | „Angebot konfigurieren“ zeigt jetzt den Konfigurator statt des Platzhalters |
| Scopes, App, Tab | unverändert |

| Datei | Inhalt |
|---|---|
| `cpq-demo/src/app/cards/cpq/Configurator.jsx` | Oberfläche, nur Bausteine aus `@hubspot/ui-extensions` |
| `cpq-demo/src/app/cards/cpq/state.js` | Zustand: Schritte, Lösungen mit einem Klick, Erstellen, Freigabe, Zurücksetzen |
| `cpq-demo/src/app/cards/cpq/format.js` | Euro- und Prozentformat |
| `cpq-demo/src/app/cards/cpq/pricing.js` | neu: `bundleOffer()` rechnet die Empfehlung |
| `cpq-demo/tests/state.test.mjs`, `card.test.mjs` | 44 neue Tests, insgesamt 93 |

## Wie die elf Punkte des Plans umgesetzt sind

| Punkt | Baustein |
|---|---|
| 1 Öffnet gefüllt | Ausgangszustand mit 8 Wallboxen, Edition Betrieb, 36 Monaten |
| 2 Preis immer sichtbar | Drei Kacheln (`Tile`) in einer Zeile über jedem Schritt. Sie scrollen mit; fest stehende Bereiche kennen die Bausteine nicht |
| 3 Gesperrtes bleibt sichtbar | Feld schreibgeschützt, `Tag` „Gesperrt“, Grund, Knopf „Auf Betrieb wechseln“ |
| 4 Pflichtteile von selbst | Tabellenzeile mit `Tag` „Automatisch ergänzt“ und Begründung |
| 5 Staffel als Fortschritt | `ProgressBar` mit Titel „Noch 2 Wallboxen bis 5 % Mengenrabatt“ und Stand „8 von 25“ |
| 6 Eine Empfehlung mit Zahl | `Alert` (Tipp) mit Mehrpreis und Knopf „Paket übernehmen“ |
| 7 „Warum dieser Preis?“ | `Accordion`, im letzten Schritt aufgeklappt |
| 8 Rabatt als Ampel | `Tag` in drei Stufen, Pflichtfeld, Knopf wechselt zu „Zur Freigabe senden“ |
| 9 Knopf sagt, was passiert | „Weiter zu Software“, „Weiter zu Service“, „Weiter zu Konditionen“ |
| 10 Ergebnis im Standard | nur Vorschau: Liste dessen, was entstehen wird. Schreiben folgt in Phase 3 |
| 11 Demo-Sicherheit | Knopf „Zurücksetzen“, Schrittanzeige anklickbar |

## Abweichungen vom Mockup

Die Bausteine geben weniger Freiheit als das Mockup.

- **Mengenzeilen.** Eine Tabelle mit den Spalten Position, Stückpreis, Menge
  und Summe. Das Mengenfeld hat keine eigene Beschriftung; die Spalte „Menge“
  übernimmt das.
- **Kennzahlen.** Drei Kacheln statt des Bausteins `Statistics`, ohne
  Trendpfeil.
- **Edition, Wartung, Laufzeit** sind Auswahllisten mit Optionsfeldern. Der
  Preis steht in der Beschriftung der Option.
- **Gesperrte Wartung.** Der Grund steht im Hilfetext der Option, ohne `Tag`.
- **Ergebnis.** Die linke und rechte Spalte der Deal-Seite füllen sich noch
  nicht. Oben steht deutlich „Vorschau: Am Deal ist nichts angelegt“.
- **Titel des Angebots** heißt „Angebot Ladeinfrastruktur, Version 1“, ohne
  Namen des Deals. Den liest die Karte erst in Phase 3.
- **Kein Aufblitzen** geänderter Werte. Die Bausteine kennen keine Animation.

## Was geprüft ist und was nicht

Geprüft, automatisch: Die 44 Tests klicken mit dem Test-Renderer von HubSpot
durch alle vier Schritte und das Demo-Drehbuch. Der Renderer lehnt alles ab,
was kein HubSpot-Baustein ist. Der Build in HubSpot läuft durch; damit ist
auch geklärt, dass der Unterordner `cards/cpq/` eingebunden wird.

Nicht geprüft: wie die Karte im Browser aussieht. Diese Umgebung hat keinen
angemeldeten Browser. Das Aussehen prüft Sven an Screenshots.

### Befunde aus Build 2 (Screenshots vom 03.12.2026) und was Build 3 ändert

| Befund | Ursache | Änderung |
|---|---|---|
| Name und Beschreibung am Mengenfeld brechen nach jedem Wort um | `StepperInput` ist schmal, Beschriftung und Hilfetext bekommen nur seine Breite | Tabelle; Text steht in einer eigenen Spalte |
| Kennzahlen stehen zu zweit und brauchen einen halben Bildschirm | `Statistics` stellt in der mittleren Spalte nur zwei nebeneinander | Drei kompakte Kacheln |
| Titel und Wert des Fortschrittsbalkens brechen gegeneinander um | beide Texte lang | Titel trägt den Anreiz, rechts steht „8 von 25“, der aktuelle Satz darunter |
| Schrittanzeige zeigt nur „Hardware“ | Variante `compact` | Standardvariante mit allen vier Namen |
| „Zurücksetzen“ rutscht in eine eigene Zeile und sieht aus wie Text | langer Hinweis, Umbruch erlaubt, Größe `xs` | kurzer Hinweis, kein Umbruch, Größe `sm` |
| Überschriften der Abschnitte sehr groß | `Heading` kennt keine Stufen | Abschnittstitel als fetter Text; `Heading` nur für die Kennzahlen |

### Befunde aus Build 3 (zweite Runde Screenshots) und was Build 4 ändert

Software, Service, Schrittanzeige, Fortschrittsbalken und Rabattfeld sehen
sauber aus. Die Tabelle der Positionen passt in die mittlere Spalte.

| Befund | Ursache | Änderung |
|---|---|---|
| Kennzahlen stehen weiter zu zweit | `AutoGrid` hält die Spaltenbreite nicht wie angegeben ein | Zeile mit drei gleich breiten Spalten (`Flex` mit `Box flex={1}`) |
| Gruppenzeilen der Positionstabelle haben Leerraum nach unten | `Text` als Absatz bringt Abstand mit | `Text inline` in allen Tabellenzellen |
| „Zurücksetzen“ sieht aus wie Text | Größe `sm` | Standardgröße wie die Knöpfe unten |

### Befunde aus Build 4 (dritte Runde Screenshots) und was Build 5 ändert

Die drei Kennzahlen stehen nebeneinander. Die Ergebnisansicht und die
Schrittanzeige nach dem Erstellen sehen sauber aus. Das Mengenfeld ohne
Beschriftung hält keine Leerzeile frei.

| Befund | Ursache | Änderung |
|---|---|---|
| Im Mengenfeld ist die Zahl nicht zu sehen, nur die Pfeile | Spaltenbreite `min` drückt das Feld zusammen | Feste Breiten: Stückpreis 110, Menge 130, Summe 110 Pixel; den Rest bekommt die Position |
| Beschreibungen in der Spalte Position brechen früh um | die Tabelle verteilte die Breite gleichmäßig | wie oben |
| Kacheln ungleich hoch | Beschriftung und Zusatz brechen um | kürzere Texte: „Pro Monat“, „Geräte, Service“, „für 36 Monate“, „322,56 € gespart“ |

Bleibt so: „Zurücksetzen“ erscheint als fetter Text ohne Rahmen. So stellt
HubSpot die sekundäre Knopf-Variante dar; eine eigene Gestaltung ist mit den
Bausteinen nicht möglich.

### Befunde aus Build 5 (vierte Runde, Schritt Hardware) und was Build 6 ändert

Die Zahl im Mengenfeld ist sichtbar, die drei Kacheln sind gleich hoch.

| Befund | Ursache | Änderung |
|---|---|---|
| „Wallbox AC 11 kW“ bricht vor „kW“ um, die Spalte Position bleibt schmal | die Tabelle verteilt freie Breite weiter auf alle Spalten | Spalte Position mit `width="max"`; geschütztes Leerzeichen zwischen Zahl und Einheit |

### Build 6 war ein Rückschritt, Build 7 nimmt ihn zurück

`width="max"` an der Spalte Position hat die Mengenspalte wieder
zusammengedrückt: Die Zahl im Mengenfeld war nicht mehr zu sehen. Build 7
stellt die Spaltenbreiten von Build 5 wieder her und behält nur das geschützte
Leerzeichen zwischen Zahl und Einheit.

Regel für die Mengentabelle: feste Pixelbreiten für Stückpreis, Menge und
Summe, keine Angabe für die Position, nie `min` oder `max`. Ein Test prüft
das. Die Spalte Position bleibt dadurch schmaler als nötig; das ist mit den
Bausteinen nicht sicher zu ändern.

## Prüfen im Test-Account (5 Minuten)

Deal öffnen, Tab „Angebot konfigurieren“, Seite neu laden.

1. Oben stehen 11.610 €, 103,04 € und 15.319,44 €, im Mengenfeld der
   Wallbox AC 11 kW steht 8.
2. Schnelllader DC 50 kW auf 1: Hinweis erscheint, Controller nennt
   „bei Schnellladern Pflicht“.
3. „Weiter zu Software“: Solar-Überschussladen ist gesperrt mit Grund.
4. „Weiter zu Service“: Installation ist Pflicht, Wartung Premium fest,
   „Rundum-Paket aktiv“.
5. „Weiter zu Konditionen“, Laufzeit 60 Monate: Monatspreis und Vertragswert
   ändern sich.
6. Rabatt auf 14: „Freigabe nötig“, Begründung eintragen,
   „Zur Freigabe senden“.
7. „Als Vertriebsleitung freigeben“: Status „Freigegeben“.
8. „Zurücksetzen“: Ausgangszustand.

Automatisch:

```bash
cd cpq-demo
npm ci
(cd src/app/cards && npm ci)
npm test
```

Erwartet: 93 Tests, 0 Fehler.

## Zurücknehmen

Build 1 mit der leeren Karte wieder ausliefern (Build 2 ist die erste Fassung
der Oberfläche):

```bash
cd cpq-demo
hs project deploy --use-env --build 1 --json
```
