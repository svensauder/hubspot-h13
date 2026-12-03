# CPQ-Karte, Phase 0: leere Karte im Test-Account

Stand: 03.12.2026. Betrifft nur den Developer-Test-Account 149288845.
Im Portal 2368160 ist nichts geändert.

## Was sich geändert hat

| Was | Wert |
|---|---|
| Account | 149288845, Typ `DEVELOPER_TEST`, Datenhaltung EU (`eu1`) |
| Projekt | `cpq-demo`, ID 345748555, Plattform-Version 2026.09 |
| App | „CPQ-Demo Ladeinfrastruktur“, ID 64901144, privat, statische Anmeldung, installiert |
| Scope der App | nur `crm.objects.deals.read` |
| Karte | „Angebot konfigurieren“ (`cpq_card`), Ort `crm.record.tab`, Objekt Deal |
| Build | 1, erfolgreich, ausgeliefert |

Der Quelltext liegt unter `cpq-demo/`. Die Karte zeigt nur einen Platzhalter.

## Befunde

- **Anmeldung.** Die CLI 8.19.0 meldet sich mit `--use-env` über
  `HUBSPOT_PERSONAL_ACCESS_KEY` und `HUBSPOT_ACCOUNT_ID` an. `hs account info`
  und `hs account list` kennen die Option nicht; zum Prüfen dient
  `hs api /account-info/v3/details --use-env`.
- **Test-Account.** `HUBSPOT_ACCOUNT_ID` zeigt direkt auf einen
  Developer-Test-Account, nicht auf ein übergeordnetes Developer-Konto. Das
  Projekt liegt deshalb im Test-Account selbst. Ein zweiter Account ist nicht
  nötig.
- **Währung und Zeitzone.** Der Account steht auf USD und US/Eastern. Für eine
  Demo in Euro in den Account-Einstellungen umstellen, bevor in Phase 3
  Produkte und Angebote entstehen.
- **Plattform-Version.** Die CLI bietet 2025.2, 2026.03 und 2026.09 an und
  nimmt 2026.09 als Standard. Das Projekt läuft auf 2026.09.
- **Vorlagen der CLI.** `hs project create` lädt Vorlagen von GitHub. Das ist
  in dieser Umgebung gesperrt. Das Gerüst ist deshalb von Hand nach der
  Entwicklerdoku angelegt; `hs project validate` meldet es als gültig.
- **Lokale Vorschau.** `hs project dev` läuft dauerhaft und fragt nach
  Eingaben. Es eignet sich nicht für diese Umgebung. Hier wird hochgeladen.

## Von Hand nötig: Karte als Tab am Deal platzieren (5 Minuten)

Das Layout der Deal-Seite lässt sich nicht per API setzen.

1. Im Test-Account 149288845 anmelden.
2. CRM → Deals → einen Deal öffnen. Gibt es keinen, einen Demo-Deal anlegen.
3. Über der mittleren Spalte auf „Anpassen“ klicken, dann „Standardansicht“.
4. In der Tab-Leiste der mittleren Spalte einen Tab hinzufügen und
   „Angebot konfigurieren“ nennen.
5. Im neuen Tab auf das Plus klicken → Kartenbibliothek → Kartentyp „App“ →
   bei „Angebot konfigurieren“ auf „Karte hinzufügen“.
6. „Speichern und beenden“.

## Prüfen

- Im Deal zeigt der Tab „Angebot konfigurieren“ den Text „Die Karte ist
  angebunden. Der Konfigurator folgt.“
- `cd cpq-demo && hs project list-builds --use-env --limit 1 --json` zeigt
  Build 1 mit `SUCCESS` und `isDeployed: true`.
- `hs project app-install-status --use-env --json` zeigt `isInstalled: true`.

## Erneut hochladen

```bash
cd cpq-demo
(cd src/app/cards && npm ci)
hs project validate --use-env --json
hs project upload --use-env --json -m "Beschreibung der Änderung"
```

## Zurücknehmen

- Tab im Layout der Deal-Seite wieder entfernen (Anpassen → Tab löschen).
- App deinstallieren: Einstellungen → Integrationen → Verknüpfte Apps.
- Projekt samt App und Karte löschen: `hs project delete --use-env` im
  Verzeichnis `cpq-demo`. Nur nach ausdrücklicher Zustimmung.

## Vor Phase 3 zu klären

- **Regel „keine Aufrufe unter `/crm/v3/objects/`“.** Line Items, Produkte,
  Angebote und Aufgaben liegen genau dort. In Phase 0 ist kein solcher Aufruf
  gefallen. Für Phase 3 braucht es eine ausdrückliche Ausnahme für den
  Test-Account, der nur erfundene Daten enthält.
- **Weitere Scopes.** Schreiben verlangt zusätzliche Scopes (Deals schreiben,
  Line Items, Produkte, Angebote). Nach jeder Scope-Änderung muss die App neu
  installiert werden: `hs project install-app --use-env --force`.
