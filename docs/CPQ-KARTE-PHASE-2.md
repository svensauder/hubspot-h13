# CPQ-Karte, Phase 2: Oberfläche mit vier Schritten

Stand: 03.12.2026. Betrifft nur den Test-Account 149288845. Die Karte
schreibt nicht nach HubSpot und liest keine Daten des Deals.

## Was sich geändert hat

| Was | Wert |
|---|---|
| Build | 2, erfolgreich, ausgeliefert |
| Karte | „Angebot konfigurieren“ zeigt jetzt den Konfigurator statt des Platzhalters |
| Scopes, App, Tab | unverändert |

| Datei | Inhalt |
|---|---|
| `cpq-demo/src/app/cards/cpq/Configurator.jsx` | Oberfläche, nur Bausteine aus `@hubspot/ui-extensions` |
| `cpq-demo/src/app/cards/cpq/state.js` | Zustand: Schritte, Lösungen mit einem Klick, Erstellen, Freigabe, Zurücksetzen |
| `cpq-demo/src/app/cards/cpq/format.js` | Euro- und Prozentformat |
| `cpq-demo/src/app/cards/cpq/pricing.js` | neu: `bundleOffer()` rechnet die Empfehlung |
| `cpq-demo/tests/state.test.mjs`, `card.test.mjs` | 42 neue Tests, insgesamt 91 |

## Wie die elf Punkte des Plans umgesetzt sind

| Punkt | Baustein |
|---|---|
| 1 Öffnet gefüllt | Ausgangszustand mit 8 Wallboxen, Edition Betrieb, 36 Monaten |
| 2 Preis immer sichtbar | `Statistics` mit drei Kennzahlen über jedem Schritt |
| 3 Gesperrtes bleibt sichtbar | Feld schreibgeschützt, `Tag` „Gesperrt“, Grund, Knopf „Auf Betrieb wechseln“ |
| 4 Pflichtteile von selbst | `Tile` mit `Tag` „Automatisch ergänzt“ und Begründung |
| 5 Staffel als Fortschritt | `ProgressBar` mit „Noch 2 Wallboxen bis 5 % Mengenrabatt“ |
| 6 Eine Empfehlung mit Zahl | `Alert` (Tipp) mit Mehrpreis und Knopf „Paket übernehmen“ |
| 7 „Warum dieser Preis?“ | `Accordion`, im letzten Schritt aufgeklappt |
| 8 Rabatt als Ampel | `Tag` in drei Stufen, Pflichtfeld, Knopf wechselt zu „Zur Freigabe senden“ |
| 9 Knopf sagt, was passiert | „Weiter zu Software“, „Weiter zu Service“, „Weiter zu Konditionen“ |
| 10 Ergebnis im Standard | nur Vorschau: Liste dessen, was entstehen wird. Schreiben folgt in Phase 3 |
| 11 Demo-Sicherheit | Knopf „Zurücksetzen“, Schrittanzeige anklickbar |

## Abweichungen vom Mockup

Die Bausteine geben weniger Freiheit als das Mockup.

- **Mengenzeilen.** Name, Beschreibung und Stückpreis stehen als Beschriftung
  und Hilfetext am Mengenfeld, die Zeilensumme rechts daneben.
- **Edition, Wartung, Laufzeit** sind Auswahllisten mit Optionsfeldern. Der
  Preis steht in der Beschriftung der Option.
- **Gesperrte Wartung.** Der Grund steht im Hilfetext der Option, ohne `Tag`.
- **Ergebnis.** Die linke und rechte Spalte der Deal-Seite füllen sich noch
  nicht. Oben steht deutlich „Vorschau: Am Deal ist nichts angelegt“.
- **Titel des Angebots** heißt „Angebot Ladeinfrastruktur, Version 1“, ohne
  Namen des Deals. Den liest die Karte erst in Phase 3.
- **Kein Aufblitzen** geänderter Werte. Die Bausteine kennen keine Animation.

## Was geprüft ist und was nicht

Geprüft, automatisch: Die 42 Tests klicken mit dem Test-Renderer von HubSpot
durch alle vier Schritte und das Demo-Drehbuch. Der Renderer lehnt alles ab,
was kein HubSpot-Baustein ist. Der Build in HubSpot läuft durch; damit ist
auch geklärt, dass der Unterordner `cards/cpq/` eingebunden wird.

Nicht geprüft: wie die Karte im Browser aussieht. Diese Umgebung hat keinen
angemeldeten Browser. Offen sind vor allem:

- ob die Tabelle der Positionen in die mittlere Spalte passt (sonst wandert
  sie laut Plan in ein seitliches Fenster),
- ob die drei Kennzahlen nebeneinander stehen,
- ob die Mengenfelder mit Summe rechts sauber in einer Zeile stehen,
- ob die Schrittanzeige anklickbar ist und nach dem Erstellen alle vier
  Schritte als erledigt zeigt.

## Prüfen im Test-Account (5 Minuten)

Deal öffnen, Tab „Angebot konfigurieren“, Seite neu laden.

1. Oben stehen 11.610 €, 103,04 € und 15.319,44 €.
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

Erwartet: 91 Tests, 0 Fehler.

## Zurücknehmen

Build 1 mit der leeren Karte wieder ausliefern:

```bash
cd cpq-demo
hs project deploy --use-env --build 1 --json
```
