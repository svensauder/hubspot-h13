# Plan: CPQ-Karte am Deal als Vorzeige-Beispiel

Stand: 03.12.2026. Phase 0 bis 2 sind ausgeführt, Phase 3 ist gebaut und im
Test-Account geprüft. Phase 4 (Aufgabe, Freigabe, Statusfeld) ist gebaut und
wartet auf die Prüfung im Test-Account. Siehe `docs/CPQ-KARTE-PHASE-0.md`
bis `-PHASE-4.md`. Build 13 ist ausgeliefert: Die Karte lädt, richtet die Demo
ein und erstellt Line Items, Betrag und Angebot über drei Functions.
Abweichung: neues HubSpot-Angebot statt Legacy-Angebot. Im Portal 2368160 ist
nichts geändert.
Klickbares Mockup: `docs/mockups/cpq-karte-mockup.html`.

## Entscheidungen (von Sven am 03.12.2026)

| Frage | Entscheidung |
|---|---|
| Zweck | Vorzeige-Beispiel für die Live-Demo im Kundengespräch |
| Katalog | Erfunden: Ladeinfrastruktur aus Hardware, Software und Service |
| Regeln | Abhängigkeiten und Ausschlüsse, Staffel- und Laufzeitpreise, Rabattgrenze mit Begründung, Empfehlungen und Bundle |
| Konto | Nur Developer-Test-Account, nicht Portal 2368160 |
| Ergebnis | Line Items am Deal und ein HubSpot-Angebot (Legacy) |
| Platzierung | Eigener Tab in der mittleren Spalte des Deals |
| Führung | Vier Schritte: Hardware, Software, Service, Konditionen |
| Gestaltung | Nur HubSpot-Bausteine, kein eigenes CSS |
| Rabatt über Grenze | Simulierte Freigabe: Begründung, Entwurf, Aufgabe für die Vertriebsleitung |

## Offen: Wer schreibt nach HubSpot?

„Nur HubSpot-Bausteine“ gilt für die Oberfläche. Die Karte läuft im Browser
und hat kein eigenes API-Token. Das SDK kann Deal-Felder lesen und die Anzeige
auffrischen, aber keine Line Items und kein Angebot anlegen. Dafür braucht es
Code auf einem Server.

Vorschlag, der im Standard bleibt: **Serverless Functions von HubSpot im selben
Projekt.** Kein zweites System, kein eigenes Hosting, ein Upload. Im
Test-Account sind sie kostenlos nutzbar. In einem echten Portal verlangen sie
Enterprise. Wer die Demo später auf Starter oder Professional nachbauen will,
tauscht nur diese eine Stelle gegen einen kleinen externen Dienst
(`hubspot.fetch()`); Regeln und Oberfläche bleiben gleich.

Der Plan unten geht von diesem Vorschlag aus. Die Alternative ohne jeden
Servercode: Die Karte rechnet und zeigt nur, Line Items und Angebot legst du
von Hand an.

## Gestaltung: was die Karte fesselnd macht

Alle Punkte sind im Mockup umgesetzt.

1. **Sie öffnet gefüllt.** Der erste Bildschirm zeigt schon eine sinnvolle
   Konfiguration mit Preis. Der Zuschauer sieht sofort ein Ergebnis und
   verändert es, statt vor einem leeren Formular zu stehen.
2. **Der Preis ist immer sichtbar.** Drei Kennzahlen stehen in jedem Schritt
   oben: einmalig, laufend pro Monat, Vertragswert. Jeder Klick ändert sie
   sofort. Das ist der stärkste Effekt in der Demo.
3. **Gesperrtes bleibt sichtbar und erklärt sich.** Eine nicht wählbare Option
   verschwindet nicht. Sie ist ausgegraut, nennt den Grund und bietet, wo es
   geht, die Lösung mit einem Klick an („Auf Betrieb wechseln“).
4. **Pflichtteile kommen von selbst.** Der Controller erscheint automatisch,
   mit Kennzeichnung und Begründung. Der Verkäufer kann ihn nicht vergessen.
5. **Staffeln als Fortschrittsbalken.** „Noch 2 Wallboxen bis 5 %
   Mengenrabatt“ macht aus einer Preisregel einen Anreiz.
6. **Eine Empfehlung pro Schritt, mit Zahl.** Das Bundle nennt den echten
   Mehrpreis und lässt sich mit einem Klick übernehmen. Nie mehr als eine
   Empfehlung gleichzeitig.
7. **„Warum dieser Preis?“** Eine aufklappbare Liste nennt jede angewendete
   Regel in einem Satz. In der Demo ist das die Antwort auf „Und woher weiß
   das System das?“.
8. **Rabatt als Ampel.** Bis zur Grenze grün, darüber gelb mit Pflichtfeld.
   Der Knopf wechselt von „Angebot erstellen“ zu „Zur Freigabe senden“. Es
   gibt keine Sackgasse.
9. **Der Knopf sagt, was passiert.** „Weiter zu Software“, nicht „Weiter“.
10. **Das Ergebnis landet sichtbar im Standard.** Nach dem Erstellen füllen
    sich Betrag, Line Items, Angebot und Aufgabe an den gewohnten Stellen der
    Deal-Seite. Die Karte listet auf, was sie angelegt hat.
11. **Demo-Sicherheit.** Ein Knopf setzt den Deal auf den Ausgangszustand
    zurück. Jeder Schritt ist über die Schrittanzeige direkt erreichbar.

Grenze der Bausteine: keine eigenen Farben, Schriften, Animationen oder
Drag-and-drop. Das Mockup hält sich daran. Ob jeder Baustein genau so aussieht
wie im Mockup, zeigt erst der Bau.

## Beispielkatalog und Regeln

Alles erfunden und in der Karte als Beispiel gekennzeichnet.

| Bereich | Positionen |
|---|---|
| Hardware, einmalig | Wallbox AC 11 kW, Wallbox AC 22 kW, Schnelllader DC 50 kW und 150 kW, Standfuß, Lastmanagement-Controller |
| Software, pro Ladepunkt und Monat | Edition Basis, Betrieb, Flotte; Module Öffentliches Laden, Solar-Überschussladen |
| Service | Installation je Gerät, Betreiber-Schulung, Wartung Basis oder Premium pro Ladepunkt und Monat |

| Regeltyp | Regel |
|---|---|
| Pflicht | Controller ab 5 Ladepunkten, bei Schnellladern oder ab Edition Betrieb |
| Pflicht | Schnelllader nur mit Installation und Wartung Premium |
| Abhängigkeit | Öffentliches Laden nur ab Edition Betrieb; Standfuß höchstens einer pro Wallbox |
| Ausschluss | Solar-Überschussladen nicht mit Schnellladern |
| Staffel | Wallboxen ab 10 Stück 5 %, ab 25 Stück 10 %; Software ab 20 Ladepunkten 10 %, ab 50 20 % |
| Laufzeit | 36 Monate 8 %, 60 Monate 15 % auf Software und Wartung |
| Bundle | Edition ab Betrieb, Installation und Wartung Premium: 5 % auf laufende Preise |
| Rabatt | Bis 10 % auf Einmalpreise frei, darüber Begründung und Freigabe, höchstens 30 % |

## Aufbau

- **Ein HubSpot-Projekt** mit einer App, einer Karte (Ort: Tab am Deal) und
  zwei Functions.
- **Katalog und Regeln als Dateien** im Projekt (`catalog`, `rules`). Git ist
  die Versionierung. Keine Datenbank, keine Custom Objects.
- **Preisrechnung als reine Funktion**: Eingabe ist die Konfiguration, Ausgabe
  sind Positionen, Summen und die Liste der angewendeten Regeln. Karte und
  Function nutzen dieselbe Datei. Damit ist sie ohne HubSpot testbar.
- **Function „laden“**: liest die gespeicherte Konfiguration des Deals.
- **Function „erstellen“**: rechnet neu, legt Line Items an (verknüpft mit
  Produkten der Produktbibliothek), setzt den Deal-Betrag, erzeugt das
  Legacy-Angebot, legt bei Rabatt über der Grenze die Aufgabe an und speichert
  die Konfiguration als Text in einem Deal-Feld.
- **Function „zurücksetzen“** (nur Demo): entfernt Line Items, Angebot und
  Aufgabe des Demo-Deals wieder.

Neue Felder am Deal im Test-Account: `cpq_configuration` (gespeicherte
Konfiguration) und `cpq_approval_status` (Freigabestatus). Im Portal 2368160
entsteht nichts.

## Bauphasen

| Phase | Inhalt | Fertig, wenn |
|---|---|---|
| 0 Vorbereitung | Developer-Konto, Test-Account, HubSpot-CLI, leere Karte als Tab am Deal | Die leere Karte erscheint im Test-Account |
| 1 Regeln | Katalog, Regeln, Preisrechnung mit Tests | Tests decken jede Regel der Tabelle oben ab |
| 2 Oberfläche | Vier Schritte, Kennzahlen, Sperren, Empfehlung, Regelliste, nur mit Bausteinen | Der Ablauf des Mockups lässt sich in HubSpot durchklicken, ohne zu schreiben |
| 3 Schreiben | Demo-Produkte anlegen, Functions laden und erstellen, Angebotsvorlage wählen | Ein Klick erzeugt Line Items, Betrag und Angebot am Demo-Deal |
| 4 Freigabe | Entwurf, Aufgabe, Freigabe-Knopf, Status | Rabatt über 10 % führt über die Freigabe zum versandbereiten Angebot |
| 5 Demo-Reife | Zurücksetzen, Fehlermeldungen, Ladezustände, Demo-Drehbuch für drei Minuten | Drei Durchläufe hintereinander ohne Handgriff außerhalb der Karte |
| 6 Dokumentation | Was gebaut ist, wie man es prüft und zurücknimmt, Handschritte in `docs/` | Ein Dritter kann die Demo nach Anleitung aufsetzen |

## Was vor dem Bau zu prüfen ist

- **Zugang.** Diese Umgebung erreicht nur Portal 2368160. Für den Bau braucht
  es den Zugang zum Test-Account. Den gibst du frei, wenn es losgehen soll.
- **Plattform-Version.** Laut HubSpot müssen Apps seit 2. November 2026 auf
  Version 2025.2 oder 2026.03 laufen. Die Entwicklerdoku war von hier nicht
  lesbar; Bausteine und Angebots-API prüfe ich in Phase 0 gegen die aktuelle
  Doku.
- **Legacy-Angebot per API.** Ob sich Entwurf, Freigabestatus und Vorlage im
  Test-Account so setzen lassen wie geplant, zeigt Phase 3. Rückfallweg: Die
  Karte legt Line Items an und öffnet den Angebots-Editor von HubSpot.
- **Breite des Tabs.** Die mittlere Spalte ist schmal. Wenn die Tabelle der
  Positionen nicht passt, wandert sie in ein seitliches Fenster (Panel).

## Umgebung für den Bau

Gebaut wird in einer eigenen Cloud-Umgebung „HubSpot CPQ-Demo“, nicht in der
Umgebung „HubSpot“. Grund: Die Umgebung „HubSpot“ ersetzt bei jedem Aufruf von
`api.hubapi.com` die Anmeldung durch den Service-Schlüssel von Portal 2368160.
Die CLI würde dort gegen das Starter-Portal laufen.

- Erlaubte Hosts: `api.hubapi.com`, `developers.hubspot.com` (Entwicklerdoku).
  Die Vorlagen der CLI von GitHub sind nicht erreichbar; das Projektgerüst
  unter `cpq-demo/` ist von Hand angelegt.
- Kein hinterlegter Schlüssel für Portal 2368160. `./scripts/snapshot.py`
  läuft dort deshalb nicht und wird in diesen Sessions ausgelassen.
- Das Setup-Skript installiert die HubSpot-CLI 8.19.0.
- Sven trägt in den Einstellungen der Umgebung zwei Variablen ein:
  `HUBSPOT_PERSONAL_ACCESS_KEY` und `HUBSPOT_ACCOUNT_ID` (ID des
  Developer-Test-Accounts, derzeit 149288845). Die CLI liest beide mit der Option `--use-env`.
- Die Regeln aus `CLAUDE.md` gelten weiter. Im Developer-Account liegen nur
  erfundene Demo-Daten.

## Demo-Drehbuch (Entwurf)

1. Deal öffnen, Tab „Angebot konfigurieren“: Preis steht schon da.
2. Einen Schnelllader hinzufügen: Controller, Installation und Wartung
   Premium setzen sich selbst, ein Modul sperrt sich mit Begründung.
3. Laufzeit auf 60 Monate: Monatspreis und Vertragswert springen.
4. Rabatt auf 14 %: Ampel wird gelb, Begründung eintragen, zur Freigabe senden.
5. Als Vertriebsleitung freigeben: Angebot, Line Items und Betrag stehen im
   Standard von HubSpot.
6. „Warum dieser Preis?“ aufklappen und zurücksetzen.
