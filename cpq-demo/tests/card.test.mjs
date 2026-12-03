// Tests der Oberfläche mit dem Test-Renderer von HubSpot. Der Renderer lehnt
// alles ab, was kein Baustein aus @hubspot/ui-extensions ist. Geklickt wird
// der Ablauf des Mockups und das Demo-Drehbuch aus docs/PLAN-CPQ-KARTE.md.

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  createRenderer, React, textOf, plain,
  Accordion, Alert, Button, Checkbox, Heading, ProgressBar,
  StepIndicator, StepperInput, TableCell, TableHeader, TableRow, Tag, Text, TextArea, ToggleGroup,
} from "./helpers.mjs";
import { Configurator } from "../src/app/cards/cpq/Configurator.jsx";

const STAT_IDS = { Einmalig: "once", "Laufend pro Monat": "monthly", Vertragswert: "contract" };

const open = () => {
  const r = createRenderer("crm.record.tab");
  r.render(React.createElement(Configurator));
  const byName = (component, name) => r.findAll(component).find((n) => n.props.name === name);
  return {
    r,
    byName,
    button: (text) => r.findAll(Button).find((b) => textOf(b) === text),
    text: () => textOf(r.getRootNode()),
    click: (text) => {
      const b = r.findAll(Button).find((x) => textOf(x) === text);
      assert.ok(b, `Knopf „${text}“ fehlt. Vorhanden: ${r.findAll(Button).map(textOf).join(", ")}`);
      assert.ok(!b.props.disabled, `Knopf „${text}“ ist gesperrt`);
      b.trigger("onClick");
    },
    setQty: (key, value) => byName(StepperInput, `quantity-${key}`).trigger("onChange", value),
    stat: (label) => textOf(r.findByTestId(Heading, `stat-${STAT_IDS[label]}`)),
    statNote: (label) => textOf(r.findByTestId(Text, `stat-${STAT_IDS[label]}-note`)),
    row: (pattern) => r.findAll(TableRow).map(textOf).find((t) => pattern.test(t)),
    alerts: () => r.findAll(Alert).map((a) => a.props.title),
    tags: () => r.findAll(Tag).map(textOf),
    step: () => r.find(StepIndicator).props.currentStep,
    gotoStep: (i) => r.find(StepIndicator).trigger("onClick", i),
  };
};

describe("Erster Bildschirm", () => {
  it("öffnet gefüllt: drei Kennzahlen mit Preis, Schritt Hardware", () => {
    const c = open();
    assert.equal(c.step(), 0);
    assert.deepEqual(c.r.find(StepIndicator).props.stepNames, ["Hardware", "Software", "Service", "Konditionen"]);
    assert.equal(c.stat("Einmalig"), "11.610 €");
    assert.equal(c.stat("Laufend pro Monat"), "103,04 €");
    assert.equal(c.stat("Vertragswert"), "15.319,44 €");
    assert.equal(c.statNote("Vertragswert"), "322,56 € gespart");
    assert.equal(c.statNote("Laufend pro Monat"), "für 36 Monate");
  });

  it("der Knopf sagt, was passiert", () => {
    const c = open();
    assert.ok(c.button("Weiter zu Software"));
    assert.equal(c.button("Zurück").props.disabled, true);
    c.click("Weiter zu Software");
    assert.ok(c.button("Weiter zu Service"));
    c.click("Weiter zu Service");
    assert.ok(c.button("Weiter zu Konditionen"));
    c.click("Weiter zu Konditionen");
    assert.ok(c.button("Angebot erstellen"));
  });

  it("der Controller erscheint von selbst, gekennzeichnet und begründet", () => {
    const c = open();
    const row = c.row(/Lastmanagement-Controller/);
    assert.match(row, /Automatisch ergänzt/);
    assert.match(row, /ab 5 Ladepunkten Pflicht/);
    assert.match(row, /1\.450 €/);
  });

  it("jeder Klick ändert die Kennzahlen sofort", () => {
    const c = open();
    c.setQty("ac11", 9);
    assert.equal(c.stat("Einmalig"), "12.880 €");
    assert.notEqual(c.stat("Laufend pro Monat"), "103,04 €");
  });
});

describe("Schritt Hardware", () => {
  it("Staffel als Fortschritt: „Noch 2 Wallboxen bis 5 %“, dann Rabatt-Kennzeichen", () => {
    const c = open();
    const bar = () => c.r.find(ProgressBar);
    assert.equal(plain(bar().props.title), "Noch 2 Wallboxen bis 5 % Mengenrabatt");
    assert.equal(bar().props.valueDescription, "8 von 25");
    assert.equal(bar().props.value, 8);
    assert.equal(bar().props.maxValue, 25);
    assert.match(c.text(), /Mengenstaffel Wallboxen: noch kein Mengenrabatt/);
    c.setQty("ac11", 9);
    assert.equal(plain(bar().props.title), "Noch 1 Wallbox bis 5 % Mengenrabatt");
    c.setQty("ac11", 10);
    assert.equal(plain(bar().props.title), "Noch 15 Wallboxen bis 10 % Mengenrabatt");
    assert.match(c.text(), /Mengenstaffel Wallboxen: aktuell 5 %/);
    assert.ok(c.tags().includes("−5 %"));
    c.setQty("ac11", 40);
    assert.equal(bar().props.title, "Höchste Staffel erreicht");
    assert.equal(bar().props.valueDescription, "40 von 25");
    assert.equal(bar().props.value, 25);
  });

  it("Standfuß: ohne Wallbox gesperrt mit Grund, sonst höchstens einer pro Wallbox", () => {
    const c = open();
    const stand = () => c.byName(StepperInput, "quantity-stand");
    assert.equal(stand().props.max, 8);
    c.setQty("ac11", 0);
    c.setQty("dc50", 1);
    assert.equal(stand().props.readOnly, true);
    assert.match(c.row(/Standfuß/), /Erst wählbar, wenn eine Wallbox im Angebot ist\. Gesperrt/);
  });

  it("Schnelllader: Hinweis erscheint", () => {
    const c = open();
    assert.deepEqual(c.alerts(), []);
    c.setQty("dc50", 1);
    assert.deepEqual(c.alerts(), ["Schnelllader verändern das Angebot"]);
  });

  it("ohne Ladepunkt: Hinweis und kein Weiter", () => {
    const c = open();
    c.setQty("ac11", 0);
    assert.equal(c.button("Weiter zu Software").props.disabled, true);
    assert.match(c.text(), /Wähle mindestens einen Ladepunkt\./);
    c.gotoStep(2);
    assert.equal(c.step(), 0);
  });
});

describe("Schritt Software", () => {
  const atSoftware = () => { const c = open(); c.click("Weiter zu Software"); return c; };

  it("Edition wählbar, Preis je Ladepunkt und Monat steht dabei", () => {
    const c = atSoftware();
    const edition = () => c.byName(ToggleGroup, "edition");
    assert.equal(edition().props.value, "betrieb");
    assert.deepEqual(edition().props.options.map((o) => plain(o.label)), [
      "Software Basis · 4 € je Ladepunkt und Monat",
      "Software Betrieb · 9 € je Ladepunkt und Monat",
      "Software Flotte · 14 € je Ladepunkt und Monat",
    ]);
    edition().trigger("onChange", "flotte");
    assert.equal(edition().props.value, "flotte");
    assert.equal(c.stat("Laufend pro Monat"), "139,84 €");
  });

  it("Öffentliches Laden: mit Basis gesperrt, sichtbar, mit Grund und Lösung in einem Klick", () => {
    const c = atSoftware();
    const pub = () => c.byName(Checkbox, "module-public");
    pub().trigger("onChange", true);
    assert.equal(pub().props.checked, true);
    c.byName(ToggleGroup, "edition").trigger("onChange", "basis");
    assert.equal(pub().props.readOnly, true);
    assert.equal(pub().props.checked, false);
    assert.match(c.text(), /Braucht die Edition Betrieb oder Flotte\./);
    c.click("Auf Betrieb wechseln");
    assert.equal(c.byName(ToggleGroup, "edition").props.value, "betrieb");
    assert.equal(pub().props.readOnly, false);
    assert.equal(pub().props.checked, true);
  });

  it("Solar-Überschussladen: mit Schnelllader gesperrt mit Grund", () => {
    const c = open();
    c.setQty("dc50", 1);
    c.click("Weiter zu Software");
    assert.equal(c.byName(Checkbox, "module-pv").props.readOnly, true);
    assert.match(c.text(), /Mit Schnellladern nicht kombinierbar\./);
  });

  it("Staffel Software zählt Ladepunkte", () => {
    const c = atSoftware();
    assert.equal(plain(c.r.find(ProgressBar).props.title), "Noch 12 Ladepunkte bis 10 % Mengenrabatt");
  });
});

describe("Schritt Service", () => {
  const atService = (before = () => {}) => {
    const c = open(); before(c); c.gotoStep(2); return c;
  };

  it("genau eine Empfehlung mit Zahl, ein Klick übernimmt sie", () => {
    const c = atService();
    assert.deepEqual(c.alerts(), ["Empfehlung: Rundum-Paket"]);
    assert.match(textOf(c.r.find(Alert)), /43,84 € pro Monat statt 51,52 €/);
    c.click("Paket übernehmen");
    assert.deepEqual(c.alerts(), ["Rundum-Paket aktiv"]);
    assert.equal(c.byName(ToggleGroup, "maintenance").props.value, "premium");
    assert.equal(c.stat("Laufend pro Monat"), "146,88 €");
  });

  it("Schnelllader: Installation und Wartung Premium fest, andere Wartung gesperrt mit Grund", () => {
    const c = atService((x) => x.setQty("dc50", 1));
    const install = c.byName(Checkbox, "installation");
    assert.equal(install.props.checked, true);
    assert.equal(install.props.readOnly, true);
    assert.ok(c.tags().includes("Pflicht"));
    const maint = c.byName(ToggleGroup, "maintenance");
    assert.equal(maint.props.value, "premium");
    assert.deepEqual(maint.props.options.map((o) => Boolean(o.readOnly)), [true, true, false]);
    assert.match(plain(maint.props.options[1].description), /Bei Schnellladern ist Wartung Premium Pflicht/);
  });

  it("Schulung lässt sich dazunehmen", () => {
    const c = atService();
    c.byName(Checkbox, "training").trigger("onChange", true);
    assert.equal(c.stat("Einmalig"), "12.300 €");
  });
});

describe("Schritt Konditionen", () => {
  const atTerms = () => { const c = open(); c.gotoStep(3); return c; };
  const discount = (c) => c.byName(StepperInput, "discount");

  it("Laufzeit ändert Monatspreis und Vertragswert", () => {
    const c = atTerms();
    const term = () => c.byName(ToggleGroup, "term");
    assert.deepEqual(term().props.options.map((o) => plain(`${o.label}: ${o.description}`)), [
      "12 Monate: Listenpreis", "36 Monate: 8 % Nachlass", "60 Monate: 15 % Nachlass",
    ]);
    assert.equal(c.r.find(StepIndicator).props.variant, undefined, "alle Schrittnamen sichtbar");
    term().trigger("onChange", "60");
    assert.equal(term().props.value, "60");
    assert.equal(c.stat("Laufend pro Monat"), "95,20 €");
    assert.equal(c.stat("Vertragswert"), "17.322 €");
  });

  it("Rabatt als Ampel: kein Rabatt, innerhalb der Grenze, Freigabe nötig", () => {
    const c = atTerms();
    assert.ok(c.tags().includes("Kein Rabatt"));
    discount(c).trigger("onChange", 10);
    assert.ok(c.tags().includes("Innerhalb der Grenze"));
    assert.ok(c.button("Angebot erstellen"));
    assert.equal(c.r.maybeFind(TextArea), null);
    discount(c).trigger("onChange", 11);
    assert.ok(c.tags().includes("Freigabe nötig"));
    assert.equal(discount(c).props.max, 30);
  });

  it("über der Grenze: Pflichtfeld, Knopf wechselt und ist erst mit Begründung frei", () => {
    const c = atTerms();
    discount(c).trigger("onChange", 14);
    assert.deepEqual(c.alerts().map(plain), ["14 % liegen über deiner Grenze von 10 %"]);
    assert.equal(c.button("Zur Freigabe senden").props.disabled, true);
    assert.match(c.text(), /Begründung fehlt \(mindestens 10 Zeichen\)\./);
    c.r.find(TextArea).trigger("onInput", "zu kurz");
    assert.equal(c.r.find(TextArea).props.error, true);
    assert.equal(c.button("Zur Freigabe senden").props.disabled, true);
    c.r.find(TextArea).trigger("onInput", "Wettbewerbsangebot liegt vor");
    assert.equal(c.button("Zur Freigabe senden").props.disabled, false);
  });

  it("Positionen: Tabelle mit Gruppen, Summen und Rabattzeile", () => {
    const c = atTerms();
    discount(c).trigger("onChange", 5);
    const rows = c.r.findAll(TableRow).map(textOf);
    assert.ok(rows.some((t) => /Hardware · einmalig/.test(t)));
    assert.ok(rows.some((t) => /Software · pro Monat/.test(t)));
    assert.ok(rows.some((t) => /Lastmanagement-Controller.*automatisch ergänzt/.test(t)));
    assert.ok(rows.some((t) => /Rabatt 5 % auf Einmalpreise.*−580,50 €/.test(t)));
    assert.ok(rows.some((t) => /Summe einmalig.*11\.029,50 €/.test(t)));
    assert.ok(rows.some((t) => /Summe pro Monat.*103,04 €/.test(t)));
  });

  it("„Warum dieser Preis?“ ist hier aufgeklappt und lässt sich überall auf- und zuklappen", () => {
    const c = open();
    const log = () => c.r.find(Accordion);
    assert.equal(log().props.open, false);
    assert.equal(log().props.title, "Warum dieser Preis? 2 Regeln angewendet");
    log().trigger("onClick");
    assert.equal(log().props.open, true);
    assert.match(textOf(log()), /Lastmanagement-Controller ergänzt/);
    c.gotoStep(3);
    assert.equal(log().props.open, true);
    log().trigger("onClick");
    assert.equal(log().props.open, false);
  });
});

describe("Demo-Drehbuch", () => {
  it("läuft von Anfang bis Zurücksetzen durch", () => {
    const c = open();
    // 1. Preis steht schon da.
    assert.equal(c.stat("Vertragswert"), "15.319,44 €");

    // 2. Schnelllader: Controller, Installation, Wartung Premium, Modul gesperrt.
    c.setQty("dc50", 1);
    assert.match(c.row(/Lastmanagement-Controller/), /bei Schnellladern Pflicht/);
    c.click("Weiter zu Software");
    assert.equal(c.byName(Checkbox, "module-pv").props.readOnly, true);
    c.click("Weiter zu Service");
    assert.equal(c.byName(Checkbox, "installation").props.readOnly, true);
    assert.equal(c.byName(ToggleGroup, "maintenance").props.value, "premium");
    assert.deepEqual(c.alerts(), ["Rundum-Paket aktiv"]);
    c.click("Weiter zu Konditionen");

    // 3. Laufzeit 60 Monate: Monatspreis und Vertragswert springen.
    const before = [c.stat("Laufend pro Monat"), c.stat("Vertragswert")];
    c.byName(ToggleGroup, "term").trigger("onChange", "60");
    assert.notEqual(c.stat("Laufend pro Monat"), before[0]);
    assert.notEqual(c.stat("Vertragswert"), before[1]);

    // 4. Rabatt 14 %: Ampel gelb, Begründung, zur Freigabe senden.
    c.byName(StepperInput, "discount").trigger("onChange", 14);
    assert.ok(c.tags().includes("Freigabe nötig"));
    c.r.find(TextArea).trigger("onInput", "Rahmenvertrag über drei Standorte in Aussicht");
    c.click("Zur Freigabe senden");
    assert.ok(c.alerts().includes("Vorschau: Am Deal ist nichts angelegt"));
    assert.ok(c.alerts().includes("Angebot wartet auf Freigabe"));
    assert.ok(c.tags().includes("Wartet auf Freigabe"));
    assert.equal(c.step(), 4);

    assert.match(c.text(), /Aufgabe „Rabatt 14 % freigeben“ für die Vertriebsleitung/);

    // 5. Als Vertriebsleitung freigeben.
    c.click("Als Vertriebsleitung freigeben");
    assert.ok(c.alerts().includes("Angebot ist freigegeben"));
    assert.ok(c.tags().includes("Freigegeben"));
    assert.match(c.text(), /für die Vertriebsleitung \(erledigt\)/);
    assert.equal(c.button("Als Vertriebsleitung freigeben"), undefined);

    // 6. „Warum dieser Preis?“ ist offen, dann zurücksetzen.
    assert.equal(c.r.find(Accordion).props.open, true);
    assert.match(textOf(c.r.find(Accordion)), /Freigabe nötig/);
    c.click("Zurücksetzen");
    assert.equal(c.step(), 0);
    assert.equal(c.stat("Vertragswert"), "15.319,44 €");
  });

  it("ohne Rabatt: „Angebot erstellen“ führt direkt zum Ergebnis, „Konfiguration ändern“ zurück", () => {
    const c = open();
    c.gotoStep(3);
    c.click("Angebot erstellen");
    assert.ok(c.alerts().includes("Angebot ist erstellt"));
    assert.ok(c.tags().includes("Versandbereit"));
    assert.match(c.text(), /5 Positionen als Line Items/);
    c.click("Konfiguration ändern");
    assert.equal(c.step(), 3);
    assert.ok(c.button("Angebot erstellen"));
  });
});

describe("Aufbau für die mittlere Spalte", () => {
  it("Mengenfelder stehen in einer Tabelle, Name und Preis in eigenen Spalten", () => {
    const c = open();
    const row = c.row(/Wallbox AC 11 kW/);
    assert.equal(row, "Wallbox AC 11 kW Ein Ladepunkt, Wandmontage 890 € 7.120 €");
    // Feste Breite: Sonst drückt die Tabelle das Feld zusammen und die Zahl verschwindet.
    const cell = c.byName(StepperInput, "quantity-ac11");
    assert.equal(cell.props.value, 8);
    assert.ok(c.r.findAll(TableCell).some((x) => x.props.width === 130), "Mengenspalte hat feste Breite");
    for (const x of [...c.r.findAll(TableCell), ...c.r.findAll(TableHeader)]) {
      assert.ok(x.props.width === undefined || typeof x.props.width === "number",
        "keine Breite min oder max: beides lässt die Zahl im Mengenfeld verschwinden");
    }
    for (const input of c.r.findAll(StepperInput)) {
      assert.equal(input.props.label, "", "Beschriftung steht in der Spalte, nicht am Feld");
      assert.equal(input.props.description, undefined);
    }
  });

  it("der Kopf bleibt einzeilig: kurzer Hinweis und Zurücksetzen", () => {
    const c = open();
    assert.match(c.text(), /^Beispielkatalog · alle Daten erfunden · Preise netto Zurücksetzen/);
  });
});
