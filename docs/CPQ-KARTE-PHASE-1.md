# CPQ-Karte, Phase 1: Katalog, Regeln, Preisrechnung

Stand: 03.12.2026. Nur Code und Tests im Repo. In HubSpot ist in dieser Phase
nichts geändert und nichts hochgeladen; im Test-Account läuft weiter Build 1
mit der leeren Karte.

## Was entstanden ist

| Datei | Inhalt |
|---|---|
| `cpq-demo/src/app/cards/cpq/catalog.js` | 16 erfundene Produkte mit SKU, Name, Beschreibung, Gruppe, Abrechnung und Preis |
| `cpq-demo/src/app/cards/cpq/rules.js` | Alle Schwellen und Sätze als Daten |
| `cpq-demo/src/app/cards/cpq/pricing.js` | `calculate(config)`: reine Funktion ohne Zugriff auf HubSpot |
| `cpq-demo/tests/pricing.test.mjs` | 49 Tests |

`calculate` nimmt die Konfiguration und gibt zurück: Positionen (einmalig und
monatlich), Summen, angewendete Regeln als Sätze, Sperren für die Oberfläche,
den Abstand zur nächsten Staffel, den Freigabebedarf und was das Erstellen
verhindert. Die Karte in Phase 2 zeigt das nur noch an.

## Abdeckung der Regeltabelle

| Regel aus dem Plan | Tests |
|---|---|
| Controller ab 5 Ladepunkten, bei Schnellladern oder ab Edition Betrieb | 6 |
| Schnelllader nur mit Installation und Wartung Premium | 3 |
| Öffentliches Laden nur ab Edition Betrieb | 2 |
| Standfuß höchstens einer pro Wallbox | 2 |
| Solar-Überschussladen nicht mit Schnellladern | 2 |
| Wallboxen ab 10 Stück 5 %, ab 25 Stück 10 % | 4 |
| Software ab 20 Ladepunkten 10 %, ab 50 20 % | 3 |
| Laufzeit 36 Monate 8 %, 60 Monate 15 % auf Software und Wartung | 5 |
| Bundle 5 % auf laufende Preise | 5 |
| Rabatt bis 10 % frei, darüber Begründung und Freigabe, höchstens 30 % | 5 |
| Katalog, Ausgangszustand, Eingaben | 12 |

Gegenprobe: Zehn Werte in `rules.js` wurden einzeln verändert. Jede Änderung
ließ mindestens einen Test scheitern. Zusätzlich stimmen die Summen bei 20.000
zufälligen Konfigurationen mit der Rechnung des Mockups überein.

## Festlegungen, die der Plan offen ließ

- **Rundung.** Der Einzelpreis wird auf Cent gerundet, die Positionssumme ist
  Einzelpreis mal Menge. So stimmen Line Items und Karte überein.
- **Nachlässe multiplizieren sich.** Staffel, Laufzeit und Bundle wirken
  nacheinander, nicht addiert. Beispiel: 9,00 € × 0,90 × 0,85 × 0,95 = 6,54 €.
- **Staffel Wallboxen** zählt nur Wallboxen und gilt nur für Wallboxen.
  **Staffel Software** zählt alle Ladepunkte und gilt für Edition und Module,
  nicht für die Wartung.
- **Rabatt** gilt für die Summe aller Einmalpreise, also auch für Installation
  und Schulung.
- **Erzwungenes überschreibt nicht.** Setzt ein Schnelllader Wartung Premium
  fest, bleibt die eigene Auswahl gespeichert und gilt wieder, sobald der
  Schnelllader entfällt.
- **Eingaben.** Mengen werden auf ganze Zahlen im erlaubten Bereich gebracht
  (Wallboxen bis 99, Schnelllader bis 20 je Typ, Rabatt 0 bis 30).
  Eine unbekannte Edition, Wartung oder Laufzeit ist ein Fehler.
- **Begründung.** Mindestens 10 Zeichen ohne Leerzeichen am Rand.

## Prüfen

```bash
cd cpq-demo
npm test
```

Erwartet in Phase 1: 49 Tests, 0 Fehler. Seit Phase 2 sind es 93. Node gibt dabei eine Warnung zum Modultyp aus;
sie ist ohne Folgen.

## Zurücknehmen

Den Commit zurücknehmen. In HubSpot gibt es nichts zurückzunehmen.

## Offen für Phase 2 und 3

- Der Build von HubSpot bindet den Unterordner `cards/cpq/` ein (geklärt in
  Phase 2, Build 2).
- Ob die Functions dieselbe Datei aus `cards/cpq/` einbinden können, zeigt
  Phase 3. Rückfallweg: Kopie beim Upload und ein Test, der beide Stände
  vergleicht.
