# CPQ-Karte, Phase 3: Die Karte schreibt an den Deal

Stand: 03.12.2026. Betrifft nur den Test-Account 149288845. Im Portal
2368160 ist nichts geändert.

**Geprüft am 03.12.2026 von Sven im Test-Account (Build 10):** „Demo
einrichten“ hat Feld und Produkte angelegt. „Angebot erstellen“ hat 5 Line
Items, den Betrag 15.319,44 € und ein veröffentlichtes Angebot erzeugt, die
Karte zeigt „Versandbereit“. Noch nicht geprüft: der Link „Angebot öffnen“
in der Karte (Build 11) und der Weg mit Rabatt über 10 %.

## Was sich geändert hat

| Was | Wert |
|---|---|
| Build | 11, erfolgreich, ausgeliefert (Build 8: Absender fehlte; Build 9: HubSpot lehnte das Veröffentlichen direkt nach dem Anlegen ab; Build 10: veröffentlicht, Link fehlte in der Karte) |
| App | neu installiert, weil sie mehr Berechtigungen braucht |
| Functions | `cpq_load`, `cpq_setup`, `cpq_create` |
| Feldgruppe am Deal | `cpq_demo` („CPQ-Demo“), angelegt über die API |
| Feld am Deal | `cpq_configuration` („CPQ-Konfiguration“), entsteht beim Klick auf „Demo einrichten“ |
| Produkte | 16 erfundene Produkte mit SKU `CPQ-…`, entstehen beim Klick auf „Demo einrichten“ |

### Berechtigungen der App

Vorher nur `crm.objects.deals.read`. Jetzt zusätzlich:

| Scope | Wofür |
|---|---|
| `crm.objects.deals.write` | Betrag und gespeicherte Konfiguration am Deal |
| `crm.schemas.deals.read`, `.write` | Feld `cpq_configuration` prüfen und anlegen |
| `crm.objects.products.read`, `.write` | Demo-Produkte suchen und anlegen |
| `crm.objects.line_items.read`, `.write` | Positionen am Deal und am Angebot |
| `crm.objects.quotes.read`, `.write` | Angebot anlegen und veröffentlichen |
| `crm.objects.contacts.read` | nur die ID des Kontakts am Deal; HubSpot veröffentlicht ein Angebot nur mit Kontakt |

Der Schlüssel der CLI ist unverändert. Er darf weiterhin weder Produkte noch
Line Items noch Angebote lesen. Deshalb richtet sich die App selbst ein, und
deshalb kann Claude das Ergebnis nicht per API nachprüfen.

### Dateien

| Datei | Inhalt |
|---|---|
| `cpq-demo/functions-src/service.js` | Logik: einrichten, laden, erstellen |
| `cpq-demo/functions-src/hubspot.js`, `entry.js` | Aufrufe an `api.hubapi.com`, gemeinsamer Rahmen mit Fehlerbehandlung |
| `cpq-demo/scripts/build-functions.mjs` | baut je Function eine Datei, damit Karte und Server dieselben Preisregeln nutzen |
| `cpq-demo/src/app/functions/Cpq*.js` | **generiert**, nicht von Hand ändern. `npm test` schlägt fehl, wenn sie veraltet sind |
| `cpq-demo/src/app/cards/cpq/backend.js` | Verbindung der Karte zu den Functions |
| `cpq-demo/tests/service.test.mjs`, `backend.test.mjs` | 38 neue Tests, insgesamt 131 |

## Was ein Klick auf „Angebot erstellen“ tut

1. Der Server rechnet die Konfiguration neu. Er vertraut den Zahlen der Karte
   nicht und lehnt ab, was die Regeln nicht erlauben.
2. Positionen, die die Karte früher an diesem Deal angelegt hat, werden
   archiviert. Von Hand angelegte Positionen bleiben.
3. Die Positionen entstehen als Line Items am Deal, verknüpft mit den
   Demo-Produkten. Der Einzelpreis enthält Staffel, Laufzeit und Paket. Der
   Sonderrabatt steht als Rabatt in Prozent an den einmaligen Positionen.
4. Ein Angebot entsteht mit eigenen Line Items, Deal und Kontakt. Gültig 30
   Tage. Absender ist die erfundene „Beispiel Ladetechnik GmbH“ mit
   `vertrieb@example.com`; ohne Firma und E-Mail veröffentlicht HubSpot nicht. Titel „Ladeinfrastruktur {Dealname}, Version n“.
5. Ohne Freigabepflicht und mit Kontakt am Deal wird das Angebot
   veröffentlicht. HubSpot lehnt das direkt nach dem Anlegen mitunter ab;
   dann wartet die Function 2,5 Sekunden und versucht es einmal neu. Den Link
   trägt HubSpot kurz danach ein; fehlt er noch, lädt die Karte ihn beim
   nächsten Öffnen nach.
6. Betrag des Deals = Vertragswert. Die Konfiguration wird im Feld
   `cpq_configuration` gespeichert und beim nächsten Öffnen geladen.

Schlägt Schritt 4 oder 5 fehl, bleiben Positionen und Betrag stehen und die
Karte zeigt den Grund unter „Hinweise“.

## Abweichungen vom Plan

| Plan | Jetzt | Grund |
|---|---|---|
| Legacy-Angebot | neues HubSpot-Angebot (`hs_template_type: CPQ_QUOTE`) | Legacy-Angebote gibt es laut Doku nur für ältere Accounts. Der Test-Account ist neu |
| Angebotsvorlage wählen | Standardvorlage von HubSpot | Die Vorlage lässt sich nur beim Anlegen setzen, die Standardvorlage greift von selbst. Eine eigene Vorlage ist ein Handgriff für später |
| Demo-Produkte per CLI anlegen | Knopf „Demo einrichten“ in der Karte | Der CLI-Schlüssel hat die Scopes nicht und wird nicht erweitert |
| Rabatt über 10 %: Aufgabe für die Vertriebsleitung | Angebot bleibt Entwurf, Status „Wartet auf Freigabe“ | Aufgabe und Freigabe sind Phase 4 |

## Von Hand nötig

- Am Demo-Deal muss ein Kontakt hängen, sonst bleibt das Angebot Entwurf.
  Im Test-Account einen erfundenen Kontakt anlegen und zuordnen.
- Einmal in der Karte „Demo einrichten“ klicken.

## So prüfst du es

1. Deal im Test-Account öffnen, Tab mit der Karte, Seite neu laden.
2. Oben steht „Die Demo ist in diesem Account noch nicht eingerichtet“.
   „Demo einrichten“ klicken. Der Hinweis verschwindet.
3. Bis „Konditionen“ durchklicken, „Angebot erstellen“.
4. Erwartet: „Angebot ist erstellt“, Link „Angebot öffnen“. In der rechten
   Spalte 5 Line Items und ein Angebot. Betrag des Deals 15.319,44 €.
5. Seite neu laden: Die Karte zeigt wieder das Ergebnis.
6. „Konfiguration ändern“, Menge ändern, erneut erstellen: Version 2, die
   alten Positionen der Karte sind ersetzt.

Bei einer Fehlermeldung: den Text aus der Karte schicken. Protokolle der
Functions: `hs project logs --use-env --function=cpq_create`. Der Befehl
nennt auch den Link zu den Protokollen in HubSpot.

## So nimmst du es zurück

- Karte auf den Stand ohne Schreiben: `hs project deploy --use-env --build 7`.
  Die Berechtigungen der App bleiben, bis `app-hsmeta.json` zurückgesetzt und
  die App neu installiert ist.
- Angebote, Line Items und Produkte (SKU beginnt mit `CPQ-`) im Test-Account
  von Hand löschen. Die Karte löscht nichts außer ihren eigenen alten
  Positionen am Deal.
- Feld `cpq_configuration` und Gruppe `cpq_demo`: Einstellungen →
  Eigenschaften → Deal-Eigenschaften.

## Aus den Versuchen übrig

Am Deal „Test - Neues Objekt (Deal)“ liegen Entwürfe aus Build 8 und 9. Die
Karte löscht keine Angebote. Von Hand entfernen, wenn sie stören.

## Ausnahme in CLAUDE.md

Für diese Phase stand in `CLAUDE.md` eine befristete Ausnahme für Endpunkte
unter `/crm/v3/objects/` im Test-Account. Sie ist wieder entfernt; die Datei
entspricht dem Stand vor der Ausnahme (Commit cc1f94b).
