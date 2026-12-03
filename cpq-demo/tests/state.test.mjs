// Tests der Zustandslogik: Schritte, Lösungen mit einem Klick, Erstellen,
// Freigabe, Zurücksetzen.

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { STEPS, initialState, reducer, previewCreated } from "../src/app/cards/cpq/state.js";
import { calculate, bundleOffer, defaultConfig } from "../src/app/cards/cpq/pricing.js";

const run = (actions, state = initialState()) => actions.reduce(reducer, state);
const qty = (key, value) => ({ type: "setQuantity", key, value });

describe("Schritte", () => {
  it("vier Schritte: Hardware, Software, Service, Konditionen", () => {
    assert.deepEqual(STEPS, ["Hardware", "Software", "Service", "Konditionen"]);
  });

  it("öffnet gefüllt im ersten Schritt", () => {
    const s = initialState();
    assert.equal(s.step, 0);
    assert.deepEqual(s.config, defaultConfig());
    assert.equal(s.created, null);
  });

  it("weiter und zurück bleiben in den Grenzen", () => {
    assert.equal(run([{ type: "back" }]).step, 0);
    assert.equal(run(Array(9).fill({ type: "next" })).step, 3);
  });

  it("jeder Schritt ist direkt erreichbar", () => {
    assert.equal(run([{ type: "goto", step: 3 }]).step, 3);
    assert.equal(run([{ type: "goto", step: 3 }, { type: "goto", step: 1 }]).step, 1);
  });

  it("ohne Ladepunkt geht es nicht weiter", () => {
    const empty = run([qty("ac11", 0)]);
    assert.equal(reducer(empty, { type: "next" }).step, 0);
    assert.equal(reducer(empty, { type: "goto", step: 2 }).step, 0);
  });
});

describe("Eingaben", () => {
  it("Mengen laufen durch die Begrenzung der Preisrechnung", () => {
    assert.equal(run([qty("dc50", 500)]).config.quantities.dc50, 20);
    assert.equal(run([qty("stand", 50)]).config.quantities.stand, 8);
  });

  it("weniger Wallboxen nehmen überzählige Standfüße mit", () => {
    const s = run([qty("stand", 8), qty("ac11", 3)]);
    assert.equal(s.config.quantities.stand, 3);
  });

  it("die Laufzeit kommt als Text aus der Auswahl und wird zur Zahl", () => {
    assert.equal(run([{ type: "setTerm", value: "60" }]).config.termMonths, 60);
  });

  it("eine unbekannte Aktion ändert nichts", () => {
    const s = initialState();
    assert.equal(reducer(s, { type: "gibtEsNicht" }), s);
  });
});

describe("Lösungen mit einem Klick", () => {
  it("„Auf Betrieb wechseln“ hebt die Sperre von Öffentliches Laden auf", () => {
    const locked = run([{ type: "setEdition", value: "basis" }, { type: "setModule", key: "public", checked: true }]);
    assert.equal(calculate(locked.config).effective.modulePublic, false);
    const fixed = reducer(locked, { type: "fixEdition" });
    assert.equal(calculate(fixed.config).effective.modulePublic, true);
  });

  it("„Paket übernehmen“ aktiviert das Bundle zum genannten Mehrpreis", () => {
    const before = initialState();
    const offer = bundleOffer(before.config);
    // 8 Ladepunkte, 36 Monate. Ohne Paket: 8 × (12 − 5) × 0,92 = 51,52.
    assert.equal(offer.monthlyDeltaWithoutBundle, 51.52);
    // Mit Paket: 8 × 7,87 + 8 × 10,49 − 103,04 = 43,84.
    assert.equal(offer.monthlyDelta, 43.84);
    assert.equal(offer.onceDelta, 0);
    const after = reducer(before, { type: "takeBundle" });
    assert.equal(calculate(after.config).effective.bundle, true);
    assert.equal(
      Math.round((calculate(after.config).totals.monthly - calculate(before.config).totals.monthly) * 100) / 100,
      offer.monthlyDelta,
    );
    assert.equal(bundleOffer(after.config), null);
  });

  it("die Empfehlung nennt die Installation, wenn sie dazukommt", () => {
    const s = run([{ type: "setInstallation", checked: false }]);
    assert.equal(bundleOffer(s.config).onceDelta, 8 * 380);
  });

  it("keine Empfehlung mit Edition Basis oder ohne Ladepunkt", () => {
    assert.equal(bundleOffer(run([{ type: "setEdition", value: "basis" }]).config), null);
    assert.equal(bundleOffer(run([qty("ac11", 0)]).config), null);
  });
});

describe("Erstellen", () => {
  const atEnd = (actions = []) => run([...actions, { type: "goto", step: 3 }]);
  const create = (state) => reducer(state, { type: "created", created: previewCreated(calculate(state.config)) });

  it("übernimmt ein Ergebnis nur im letzten Schritt", () => {
    assert.equal(create(run([])).created, null);
    assert.equal(create(atEnd()).created.status, "ready");
  });

  it("Vorschau: bis 10 % Rabatt versandbereit, darüber wartet sie auf Freigabe", () => {
    assert.equal(create(atEnd([{ type: "setDiscount", value: 10 }])).created.status, "ready");
    const waiting = create(atEnd([{ type: "setDiscount", value: 14 }, { type: "setReason", value: "Wettbewerbsangebot liegt vor" }]));
    assert.deepEqual(
      { status: waiting.created.status, preview: waiting.created.preview, n: waiting.created.lineItems, rabatt: waiting.created.discountPercent },
      { status: "waiting", preview: true, n: 5, rabatt: 14 },
    );
  });

  it("ein leeres Ergebnis beendet nur den laufenden Aufruf", () => {
    const s = reducer(reducer(atEnd(), { type: "busy", what: "create" }), { type: "created", created: null });
    assert.deepEqual({ busy: s.busy, created: s.created }, { busy: null, created: null });
  });

  it("„Konfiguration ändern“ führt zurück in den letzten Schritt und behält die Konfiguration", () => {
    const created = create(atEnd([qty("ac22", 4)]));
    const edited = reducer(created, { type: "edit" });
    assert.equal(edited.created, null);
    assert.equal(edited.step, 3);
    assert.equal(edited.config.quantities.ac22, 4);
  });

  it("Zurücksetzen stellt den Ausgangszustand her", () => {
    const s = run([qty("dc150", 3), { type: "setTerm", value: "60" }, { type: "goto", step: 3 }, { type: "created", created: { status: "ready" } }, { type: "reset" }]);
    assert.deepEqual(s, initialState());
  });
});

describe("Verbindung zu HubSpot", () => {
  const setup = { propertyReady: true, productsFound: 16, productsExpected: 16, complete: true };

  it("Laden ohne Gespeichertes: Vorbelegung bleibt, Einrichtung ist bekannt", () => {
    const s = reducer(reducer(initialState(), { type: "loading" }), { type: "loaded", setup, config: null, created: null });
    assert.deepEqual({ loading: s.loading, step: s.step, created: s.created, setup: s.setup }, { loading: false, step: 0, created: null, setup });
    assert.deepEqual(s.config, initialState().config);
  });

  it("Laden mit Gespeichertem: Konfiguration und Angebot sind wieder da", () => {
    const config = { ...initialState().config, termMonths: 60 };
    const s = reducer(initialState(), { type: "loaded", setup, config, created: { status: "ready", version: 2 } });
    assert.equal(s.config.termMonths, 60);
    assert.equal(s.created.version, 2);
    assert.equal(s.step, 3);
  });

  it("Gespeichertes, das nicht mehr zum Katalog passt, wird verworfen", () => {
    const s = reducer(initialState(), { type: "loaded", setup, config: { edition: "gibtsnicht" }, created: { status: "ready" } });
    assert.deepEqual(s.config, initialState().config);
    assert.equal(s.created, null);
  });

  it("Fehler beendet Laden und laufenden Aufruf, der nächste Versuch löscht die Meldung", () => {
    const failed = reducer(reducer(initialState(), { type: "busy", what: "create" }), { type: "failed", error: "kein Zugriff" });
    assert.deepEqual({ busy: failed.busy, error: failed.error }, { busy: null, error: "kein Zugriff" });
    assert.equal(reducer(failed, { type: "busy", what: "create" }).error, null);
    assert.equal(reducer(initialState(), { type: "failed" }).error, "Unbekannter Fehler");
  });

  it("Zurücksetzen behält den Stand der Einrichtung", () => {
    const s = reducer(reducer(initialState(), { type: "loaded", setup }), { type: "reset" });
    assert.deepEqual(s.setup, setup);
  });
});
