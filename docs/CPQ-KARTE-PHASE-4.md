# CPQ-Karte, Phase 4: Freigabe bei Rabatt über 10 %

Stand: 03.12.2026. Betrifft nur den Test-Account 149288845. Im Portal
2368160 ist nichts geändert.

**Noch nicht bewiesen:** Build 13 ist ausgeliefert, der Weg über die Freigabe
ist in HubSpot noch nicht geklickt. Die Tests prüfen die Logik gegen eine
nachgestellte HubSpot-API. Unsicher ist vor allem, ob die App Aufgaben
anlegen darf, siehe „Berechtigungen“.

## Was sich geändert hat

| Was | Wert |
|---|---|
| Build | 13, erfolgreich, ausgeliefert (Build 12 wurde nicht ausgeliefert, siehe „Berechtigungen“) |
| Function | neu: `cpq_approve` |
| Feld am Deal | neu: `cpq_approval_status` („CPQ-Freigabestatus“), Auswahlliste in der Gruppe `cpq_demo`. Entsteht beim Klick auf „Demo einrichten“ |
| Werte des Feldes | `not_needed` Keine Freigabe nötig, `pending` Wartet auf Freigabe, `approved` Freigegeben |

Vor dem Anlegen geprüft: Am Deal gibt es kein Standardfeld für den Stand
einer Rabattfreigabe. Der Status des Angebots (`hs_status`) liegt am Angebot,
nicht am Deal, und taugt deshalb nicht für Deal-Listen und Berichte.

| Datei | Inhalt |
|---|---|
| `cpq-demo/functions-src/service.js` | Aufgabe anlegen, `approveQuote()`, Statusfeld, Einrichtung für zwei Felder |
| `cpq-demo/functions-src/approve.js` | Einstieg der Function `cpq_approve` |
| `cpq-demo/src/app/cards/cpq/Configurator.jsx` | Knopf „Als Vertriebsleitung freigeben“, Status „Freigegeben“, Aufgabe in der Ergebnisliste |
| Tests | 11 neue, insgesamt 142 |

## Ablauf

1. Rabatt über 10 % mit Begründung, Klick auf „Zur Freigabe senden“.
2. Line Items und Betrag entstehen wie in Phase 3. Das Angebot bleibt
   Entwurf. Am Deal entsteht die Aufgabe „Rabatt 14 % freigeben: {Dealname}“
   mit hoher Priorität, fällig sofort, zugewiesen an den Zuständigen des
   Deals. Die Begründung steht im Text der Aufgabe.
   `cpq_approval_status` = Wartet auf Freigabe.
3. Klick auf „Als Vertriebsleitung freigeben“: Das Angebot wird
   veröffentlicht, die Aufgabe erledigt, `cpq_approval_status` = Freigegeben.
   Die Karte zeigt „Freigegeben“ und den Link.
4. Wird stattdessen die Konfiguration geändert und neu erstellt, schließt die
   Karte die offene Aufgabe der alten Version mit dem Vermerk „Überholt“.

Ohne Rabatt über 10 % bleibt alles wie in Phase 3, das Feld steht auf „Keine
Freigabe nötig“.

## Grenzen

- **Die Freigabe ist gespielt.** Jeder, der die Karte sieht, kann freigeben.
  Für einen echten Betrieb müsste die Function prüfen, wer klickt. Die Karte
  sagt das im Hinweis „Nur in der Demo“.
- **Zuständiger der Aufgabe** ist der Zuständige des Deals. Eine eigene
  Rolle „Vertriebsleitung“ gibt es im Test-Account mit einem Nutzer nicht.
- HubSpot hat eigene Angebotsfreigaben in den Einstellungen. Die Karte nutzt
  sie nicht, weil sie sich nicht per API auslösen lassen.

## Berechtigungen

Die Scopes `crm.objects.tasks.read` und `.write` lehnt HubSpot für diese App
ab („isn't available to this app“). Build 12 mit diesen Scopes wurde deshalb
nicht ausgeliefert. Build 13 hat dieselben Scopes wie Phase 3. Ob das für
Aufgaben reicht, zeigt der erste Klick. Reicht es nicht, entsteht alles
außer der Aufgabe, und die Karte zeigt den Grund unter „Hinweise“.

## Von Hand nötig

- Einmal „Demo einrichten“ klicken. Die Karte meldet, dass das Deal-Feld
  „CPQ-Freigabestatus“ fehlt.
- Am Deal muss ein Kontakt hängen (wie in Phase 3).

## So prüfst du es

1. Deal öffnen, Seite neu laden. Hinweis „Es fehlt noch: das Deal-Feld
   „CPQ-Freigabestatus““. „Demo einrichten“ klicken.
2. „Konfiguration ändern“, im Schritt Konditionen Rabatt 14 %, Begründung
   eintragen, „Zur Freigabe senden“.
3. Erwartet: „Angebot wartet auf Freigabe“. In den Aktivitäten des Deals die
   Aufgabe. Rechts ein neues Angebot als Entwurf.
4. „Als Vertriebsleitung freigeben“.
5. Erwartet: „Angebot ist freigegeben“ mit Link, Aufgabe erledigt. Unter
   Deal-Eigenschaften steht „CPQ-Freigabestatus“ auf „Freigegeben“.

## So nimmst du es zurück

- Stand von Phase 3: `hs project deploy --use-env --build 11`.
- Feld `cpq_approval_status`: Einstellungen → Eigenschaften →
  Deal-Eigenschaften, Gruppe „CPQ-Demo“.
- Aufgaben und Angebote aus den Versuchen im Test-Account von Hand löschen.
