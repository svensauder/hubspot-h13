// Die Karte mit nachgestellten Functions: laden, einrichten, erstellen,
// Fehler. Der echte Lauf gegen HubSpot ist damit nicht bewiesen.

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createRenderer, React, textOf, Alert, Button, Link, LoadingSpinner, StepIndicator, Tag } from "./helpers.mjs";
import { Configurator } from "../src/app/cards/cpq/Configurator.jsx";
import { createBackend } from "../src/app/cards/cpq/backend.js";
import { defaultConfig } from "../src/app/cards/cpq/pricing.js";

const READY = { propertyReady: true, productsFound: 16, productsExpected: 16, complete: true };
const EMPTY = { propertyReady: false, missingProperties: ["CPQ-Konfiguration", "CPQ-Freigabestatus"], productsFound: 0, productsExpected: 16, complete: false };
const CREATED = {
  version: 1, title: "Ladeinfrastruktur Parkhaus Nordkai, Version 1", status: "ready", quoteId: "4711",
  quoteLink: "https://example.invalid/angebot", lineItems: 5, amount: 15319.44, termMonths: 36, discountPercent: 0, warnings: [],
};
const tick = async () => { for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setImmediate(resolve)); };

// Nachgestellte Functions: antworten in der Form { statusCode, body }.
function fakeServerless(answers) {
  const calls = [];
  const serverless = async (name, options) => {
    calls.push({ name, options });
    const answer = answers[name];
    if (answer instanceof Error) throw answer;
    return { statusCode: 200, body: typeof answer === "function" ? answer(options) : answer };
  };
  return { serverless, calls };
}

async function open(answers, onChanged) {
  const fake = fakeServerless(answers);
  const r = createRenderer("crm.record.tab");
  r.render(React.createElement(Configurator, { backend: createBackend(fake.serverless), onChanged }));
  const spinner = r.findAll(LoadingSpinner).length;
  await tick();
  return {
    r, spinner, calls: fake.calls,
    alerts: () => r.findAll(Alert).map((a) => a.props.title),
    text: () => textOf(r.getRootNode()),
    button: (text) => r.findAll(Button).find((b) => textOf(b) === text),
    click: async (text) => {
      const b = r.findAll(Button).find((x) => textOf(x) === text);
      assert.ok(b, `Knopf „${text}“ fehlt. Vorhanden: ${r.findAll(Button).map(textOf).join(", ")}`);
      assert.ok(!b.props.disabled, `Knopf „${text}“ ist gesperrt`);
      b.trigger("onClick");
      await tick();
    },
    gotoStep: (i) => r.find(StepIndicator).trigger("onClick", i),
  };
}

describe("Laden", () => {
  it("zeigt erst den Ladehinweis, dann die Karte; die Deal-ID kommt von HubSpot", async () => {
    const c = await open({ cpq_load: { ok: true, setup: READY, config: null, created: null } });
    assert.equal(c.spinner, 1);
    assert.equal(c.r.findAll(LoadingSpinner).length, 0);
    assert.deepEqual(c.calls, [{ name: "cpq_load", options: { parameters: {}, propertiesToSend: ["hs_object_id"] } }]);
    assert.deepEqual(c.alerts(), []);
    assert.ok(c.button("Weiter zu Software"));
  });

  it("ein gespeichertes Angebot ist nach dem Öffnen wieder da", async () => {
    const c = await open({ cpq_load: { ok: true, setup: READY, config: { ...defaultConfig(), termMonths: 60 }, created: { ...CREATED, termMonths: 60 } } });
    assert.ok(c.alerts().includes("Angebot ist erstellt"));
    assert.equal(c.r.find(Link).props.href, "https://example.invalid/angebot");
    assert.match(c.text(), /Vertragswert über 60 Monate/);
    assert.ok(!c.alerts().includes("Vorschau: Am Deal ist nichts angelegt"));
  });

  it("Fehler beim Laden: Meldung, Karte bleibt bedienbar", async () => {
    const c = await open({ cpq_load: { ok: false, error: "Dieser App fehlt die Berechtigung." } });
    assert.deepEqual(c.alerts(), ["Das hat nicht geklappt"]);
    assert.match(c.text(), /Dieser App fehlt die Berechtigung\./);
    assert.ok(c.button("Weiter zu Software"));
  });

  it("antwortet die Function gar nicht, gibt es auch eine Meldung", async () => {
    const c = await open({ cpq_load: new Error("Zeitüberschreitung") });
    assert.match(c.text(), /Zeitüberschreitung/);
  });
});

describe("Einrichten", () => {
  it("sagt, was fehlt, sperrt das Erstellen und richtet mit einem Klick ein", async () => {
    const c = await open({
      cpq_load: { ok: true, setup: EMPTY, config: null, created: null },
      cpq_setup: { ok: true, propertyCreated: true, productsCreated: 16, setup: READY },
    });
    assert.deepEqual(c.alerts(), ["Die Demo ist in diesem Account noch nicht eingerichtet"]);
    assert.match(c.text(), /Es fehlt noch: die Deal-Felder „CPQ-Konfiguration“ und „CPQ-Freigabestatus“ und 16 von 16 Demo-Produkten\./);
    c.gotoStep(3);
    assert.equal(c.button("Angebot erstellen").props.disabled, true);
    assert.match(c.text(), /Erst die Demo einrichten\./);
    await c.click("Demo einrichten");
    assert.deepEqual(c.alerts().filter((t) => /eingerichtet/.test(t)), []);
    assert.equal(c.button("Angebot erstellen").props.disabled, false);
  });

  it("scheitert die Einrichtung, bleibt der Hinweis stehen", async () => {
    const c = await open({
      cpq_load: { ok: true, setup: EMPTY, config: null, created: null },
      cpq_setup: { ok: false, error: "Produkte lassen sich nicht anlegen." },
    });
    await c.click("Demo einrichten");
    assert.deepEqual(c.alerts(), ["Das hat nicht geklappt", "Die Demo ist in diesem Account noch nicht eingerichtet"]);
    assert.ok(c.button("Demo einrichten"));
  });
});

describe("Erstellen", () => {
  it("schickt die Konfiguration, zeigt das Ergebnis und lässt den Datensatz neu laden", async () => {
    let refreshed = 0;
    const c = await open({
      cpq_load: { ok: true, setup: READY, config: null, created: null },
      cpq_create: { ok: true, created: CREATED },
    }, () => { refreshed += 1; });
    c.gotoStep(3);
    await c.click("Angebot erstellen");
    assert.deepEqual(c.calls[1].options, { parameters: { config: defaultConfig() }, propertiesToSend: ["hs_object_id"] });
    assert.ok(c.alerts().includes("Angebot ist erstellt"));
    assert.ok(c.r.findAll(Tag).map(textOf).includes("Versandbereit"));
    assert.match(c.text(), /Angebot „Ladeinfrastruktur Parkhaus Nordkai, Version 1“ mit Link zum Versenden/);
    assert.equal(refreshed, 1);
  });

  it("zeigt Hinweise der Function und den Entwurf", async () => {
    const c = await open({
      cpq_load: { ok: true, setup: READY, config: null, created: null },
      cpq_create: { ok: true, created: { ...CREATED, status: "draft", quoteLink: null, warnings: ["Am Deal hängt kein Kontakt."] } },
    });
    c.gotoStep(3);
    await c.click("Angebot erstellen");
    assert.deepEqual(c.alerts(), ["Angebot liegt als Entwurf am Deal", "Hinweise"]);
    assert.match(c.text(), /Am Deal hängt kein Kontakt\./);
    assert.equal(c.r.findAll(Link).length, 0);
  });

  it("ohne Angebot: sagt klar, was am Deal steht", async () => {
    const c = await open({
      cpq_load: { ok: true, setup: READY, config: null, created: null },
      cpq_create: { ok: true, created: { ...CREATED, status: "none", quoteLink: null, title: null, warnings: ["kein Zugriff auf Angebote"] } },
    });
    c.gotoStep(3);
    await c.click("Angebot erstellen");
    assert.ok(c.alerts().includes("Positionen und Betrag stehen am Deal, das Angebot fehlt"));
    assert.doesNotMatch(c.text(), /Angebot „/);
  });

  it("Fehler: Meldung, kein Ergebnis, erneuter Versuch möglich", async () => {
    let refreshed = 0;
    const c = await open({
      cpq_load: { ok: true, setup: READY, config: null, created: null },
      cpq_create: { ok: false, error: "Begründung fehlt" },
    }, () => { refreshed += 1; });
    c.gotoStep(3);
    await c.click("Angebot erstellen");
    assert.deepEqual(c.alerts(), ["Das hat nicht geklappt"]);
    assert.equal(c.button("Angebot erstellen").props.disabled, false);
    assert.equal(refreshed, 0);
  });
});

describe("Freigeben", () => {
  const WAITING = {
    ...CREATED, status: "waiting", quoteLink: null, discountPercent: 14, taskId: "8801",
    taskSubject: "Rabatt 14 % freigeben: Parkhaus Nordkai", approved: false,
  };
  const config = { ...defaultConfig(), discountPercent: 14, discountReason: "Wettbewerbsangebot liegt vor" };

  it("ein wartendes Angebot zeigt Aufgabe und Freigabe-Knopf; der Klick gibt frei", async () => {
    let refreshed = 0;
    const c = await open({
      cpq_load: { ok: true, setup: READY, config, created: WAITING },
      cpq_approve: { ok: true, created: { ...WAITING, status: "ready", approved: true, quoteLink: "https://example.invalid/angebot" } },
    }, () => { refreshed += 1; });
    assert.deepEqual(c.alerts(), ["Angebot wartet auf Freigabe", "Nur in der Demo"]);
    assert.match(c.text(), /Aufgabe „Rabatt 14 % freigeben: Parkhaus Nordkai“ für die Vertriebsleitung/);
    await c.click("Als Vertriebsleitung freigeben");
    assert.deepEqual(c.calls[1], { name: "cpq_approve", options: { parameters: {}, propertiesToSend: ["hs_object_id"] } });
    assert.deepEqual(c.alerts(), ["Angebot ist freigegeben"]);
    assert.ok(c.r.findAll(Tag).map(textOf).includes("Freigegeben"));
    assert.equal(c.r.find(Link).props.href, "https://example.invalid/angebot");
    assert.match(c.text(), /für die Vertriebsleitung \(erledigt\)/);
    assert.equal(refreshed, 1);
  });

  it("scheitert die Freigabe, wartet das Angebot weiter und der Knopf bleibt", async () => {
    const c = await open({
      cpq_load: { ok: true, setup: READY, config, created: WAITING },
      cpq_approve: { ok: false, error: "Das Angebot ließ sich nicht veröffentlichen: Kontakt fehlt" },
    });
    await c.click("Als Vertriebsleitung freigeben");
    assert.deepEqual(c.alerts(), ["Das hat nicht geklappt", "Angebot wartet auf Freigabe", "Nur in der Demo"]);
    assert.equal(c.button("Als Vertriebsleitung freigeben").props.disabled, false);
  });

  it("nur ein Feld fehlt: Der Hinweis nennt es beim Namen", async () => {
    const c = await open({ cpq_load: { ok: true, setup: { ...READY, missingProperties: ["CPQ-Freigabestatus"], complete: false }, config: null, created: null } });
    assert.match(c.text(), /Es fehlt noch: das Deal-Feld „CPQ-Freigabestatus“\. Ein Klick legt es an\./);
  });
});

describe("Antwortform", () => {
  it("versteht die Antwort mit und ohne Hülle { statusCode, body }", async () => {
    const direct = createBackend(async () => ({ ok: true, setup: READY }));
    assert.deepEqual((await direct.load()).setup, READY);
    const wrapped = createBackend(async () => ({ statusCode: 200, body: { ok: true, setup: READY } }));
    assert.deepEqual((await wrapped.load()).setup, READY);
    await assert.rejects(createBackend(async () => undefined).load(), /nicht geantwortet/);
  });
});
