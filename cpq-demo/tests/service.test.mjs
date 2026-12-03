// Tests der Serverlogik gegen eine nachgestellte HubSpot-API. Sie prüfen, was
// die Functions an HubSpot schicken würden. Ob HubSpot es annimmt, zeigt nur
// der Lauf im Test-Account.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import { ApiError } from "../functions-src/hubspot.js";
import {
  APPROVAL_PROPERTY, CONFIG_PROPERTY, approveQuote, createQuote, findProducts, lineItemProperties, loadState, runSetup, setupStatus,
} from "../functions-src/service.js";
import { PRODUCTS } from "../src/app/cards/cpq/catalog.js";
import { calculate, defaultConfig } from "../src/app/cards/cpq/pricing.js";

const ALL_SKUS = Object.values(PRODUCTS).map((p) => p.sku);
const NOW = new Date("2026-12-03T10:00:00Z");

// Nachgestellte API: merkt sich alle Aufrufe und antwortet aus einem Zustand.
function fakeApi(options = {}) {
  const state = {
    property: options.property ?? true,
    missing: options.missing ?? [],
    skus: options.skus ?? ALL_SKUS,
    saved: options.saved ?? null,
    contacts: options.contacts ?? ["901"],
    dealName: options.dealName ?? "Parkhaus Nordkai",
    fail: options.fail ?? {},
    nextId: 1000,
  };
  const calls = [];
  const call = (method) => async (path, body) => {
    calls.push({ method, path, body });
    for (const [needle, error] of Object.entries(state.fail)) {
      if (`${method} ${path}`.startsWith(needle)) throw error;
    }
    if (method === "GET" && path.startsWith("/crm/v3/properties/deals/")) {
      if (!state.property || state.missing.includes(path.split("/").pop())) throw new ApiError(404, "nicht gefunden", path);
      return { name: CONFIG_PROPERTY };
    }
    if (path === "/crm/v3/properties/deals") {
      state.property = true;
      state.missing = state.missing.filter((name) => name !== body.name);
      return {};
    }
    if (method === "POST" && path === "/crm/v3/objects/tasks") return { id: "8801" };
    if (path === "/crm/v3/objects/products/search") {
      return { results: state.skus.map((sku, i) => ({ id: String(500 + i), properties: { hs_sku: sku } })) };
    }
    if (path === "/crm/v3/objects/products/batch/create") {
      state.skus = [...state.skus, ...body.inputs.map((x) => x.properties.hs_sku)];
      return { results: [] };
    }
    if (method === "GET" && path.startsWith("/crm/v3/objects/deals/")) {
      return {
        id: "77",
        properties: { dealname: state.dealName, hubspot_owner_id: "55", [CONFIG_PROPERTY]: state.saved ? JSON.stringify(state.saved) : null },
        associations: state.contacts.length
          ? { contacts: { results: state.contacts.map((id) => ({ id, type: "deal_to_contact" })) } }
          : undefined,
      };
    }
    if (path === "/crm/v3/objects/line_items/batch/create") {
      return { results: body.inputs.map(() => ({ id: String(state.nextId++) })) };
    }
    if (method === "POST" && path === "/crm/v3/objects/quotes") return { id: "4711" };
    if (method === "GET" && path.startsWith("/crm/v3/objects/quotes/")) {
      return { properties: { hs_quote_link: "https://example.invalid/angebot", hs_status: "APPROVAL_NOT_NEEDED" } };
    }
    return {};
  };
  return { get: call("GET"), post: call("POST"), patch: call("PATCH"), calls, state };
}
const find = (api, method, path) => api.calls.filter((c) => c.method === method && c.path.startsWith(path));

describe("Einrichtung", () => {
  it("meldet, was fehlt", async () => {
    const status = await setupStatus(fakeApi({ property: false, skus: ALL_SKUS.slice(0, 3) }));
    assert.deepEqual(status, {
      propertyReady: false, missingProperties: ["CPQ-Konfiguration", "CPQ-Freigabestatus"],
      productsFound: 3, productsExpected: 16, complete: false,
    });
    const onlyStatus = await setupStatus(fakeApi({ missing: [APPROVAL_PROPERTY] }));
    assert.deepEqual(
      { ready: onlyStatus.propertyReady, missing: onlyStatus.missingProperties, complete: onlyStatus.complete },
      { ready: true, missing: ["CPQ-Freigabestatus"], complete: false },
    );
    assert.equal((await setupStatus(fakeApi())).complete, true);
  });

  it("sucht Produkte über die SKU in Kleinbuchstaben und ordnet sie wieder zu", async () => {
    const api = fakeApi();
    const bySku = await findProducts(api);
    const filter = api.calls[0].body.filterGroups[0].filters[0];
    assert.equal(filter.propertyName, "hs_sku");
    assert.ok(filter.values.every((v) => v === v.toLowerCase()));
    assert.equal(Object.keys(bySku).length, 16);
    assert.ok(bySku["CPQ-HW-AC11"]);
  });

  it("legt Feld und alle 16 Produkte an, mit deutscher Beschriftung und Beschreibung", async () => {
    const api = fakeApi({ property: false, skus: [] });
    const result = await runSetup(api);
    assert.deepEqual({ p: result.propertyCreated, n: result.productsCreated }, { p: true, n: 16 });
    assert.equal(result.setup.complete, true);
    const property = find(api, "POST", "/crm/v3/properties/deals").find((c) => c.path === "/crm/v3/properties/deals").body;
    assert.equal(property.name, "cpq_configuration");
    assert.equal(property.label, "CPQ-Konfiguration");
    assert.ok(property.description.length > 40);
    const products = find(api, "POST", "/crm/v3/objects/products/batch/create")[0].body.inputs;
    assert.equal(products.length, 16);
    const monthly = products.filter((p) => p.properties.recurringbillingfrequency === "monthly");
    assert.equal(monthly.length, 7);
    assert.ok(products.every((p) => /Erfundenes Beispielprodukt/.test(p.properties.description)));
  });

  it("legt das Feld für den Freigabestatus als Auswahlliste nach, wenn nur es fehlt", async () => {
    const api = fakeApi({ missing: [APPROVAL_PROPERTY] });
    const result = await runSetup(api);
    assert.equal(result.propertyCreated, true);
    const posted = api.calls.filter((c) => c.method === "POST" && c.path === "/crm/v3/properties/deals").map((c) => c.body);
    assert.equal(posted.length, 1);
    assert.deepEqual(
      { name: posted[0].name, label: posted[0].label, type: posted[0].type, values: posted[0].options.map((o) => o.value), labels: posted[0].options.map((o) => o.label) },
      { name: "cpq_approval_status", label: "CPQ-Freigabestatus", type: "enumeration", values: ["not_needed", "pending", "approved"], labels: ["Keine Freigabe nötig", "Wartet auf Freigabe", "Freigegeben"] },
    );
    assert.ok(posted[0].description.length > 40);
  });

  it("ist mehrfach aufrufbar: legt nur Fehlendes an", async () => {
    const api = fakeApi({ skus: ALL_SKUS.slice(0, 14) });
    const result = await runSetup(api);
    assert.deepEqual({ p: result.propertyCreated, n: result.productsCreated }, { p: false, n: 2 });
    const again = await runSetup(api);
    assert.equal(again.productsCreated, 0);
  });

  it("eine vorhandene Feldgruppe ist kein Fehler", async () => {
    const api = fakeApi({ property: false, fail: { "POST /crm/v3/properties/deals/groups": new ApiError(409, "gibt es schon") } });
    assert.equal((await runSetup(api)).propertyCreated, true);
  });
});

describe("Laden", () => {
  it("liefert gespeicherte Konfiguration und Angebot", async () => {
    const saved = { v: 1, config: { ...defaultConfig(), termMonths: 60 }, created: { version: 2, status: "ready" } };
    const state = await loadState(fakeApi({ saved }), "77");
    assert.equal(state.config.termMonths, 60);
    assert.equal(state.created.version, 2);
    assert.equal(state.dealName, "Parkhaus Nordkai");
  });

  it("lädt den Link nach, wenn er beim Erstellen noch fehlte", async () => {
    const saved = { v: 1, config: defaultConfig(), created: { version: 1, status: "ready", quoteId: "4711", quoteLink: null } };
    const state = await loadState(fakeApi({ saved }), "77");
    assert.equal(state.created.quoteLink, "https://example.invalid/angebot");
    const failing = fakeApi({ saved, fail: { "GET /crm/v3/objects/quotes/": new ApiError(404, "weg") } });
    assert.equal((await loadState(failing, "77")).created.quoteLink, null);
  });

  it("ohne Feld fragt es das Feld nicht ab und liefert nichts Gespeichertes", async () => {
    const api = fakeApi({ property: false });
    const state = await loadState(api, "77");
    assert.equal(state.setup.complete, false);
    assert.equal(state.config, null);
    assert.ok(!find(api, "GET", "/crm/v3/objects/deals/")[0].path.includes(CONFIG_PROPERTY));
  });

  it("kaputter Feldinhalt gilt als leer", async () => {
    const api = fakeApi();
    api.state.saved = "kein Objekt";
    assert.equal((await loadState(api, "77")).config, null);
  });
});

describe("Erstellen", () => {
  it("legt Line Items am Deal an, eigene fürs Angebot, das Angebot und den Betrag", async () => {
    const api = fakeApi();
    const { ok, created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(ok, true);

    const batches = find(api, "POST", "/crm/v3/objects/line_items/batch/create");
    assert.equal(batches.length, 2);
    const [dealLines, quoteLines] = batches.map((b) => b.body.inputs);
    assert.equal(dealLines.length, 5);
    assert.ok(dealLines.every((l) => l.associations[0].to.id === "77" && l.associations[0].types[0].associationTypeId === 20));
    assert.ok(quoteLines.every((l) => l.associations === undefined));
    assert.ok(dealLines.every((l) => l.properties.hs_product_id), "mit Produktbibliothek verknüpft");

    const quote = find(api, "POST", "/crm/v3/objects/quotes")[0].body;
    assert.deepEqual(quote.properties, {
      hs_title: "Ladeinfrastruktur Parkhaus Nordkai, Version 1",
      hs_expiration_date: "2027-01-02",
      hs_template_type: "CPQ_QUOTE",
      hs_status: "DRAFT",
      hs_sender_company_name: "Beispiel Ladetechnik GmbH",
      hs_sender_firstname: "Demo",
      hs_sender_lastname: "Vertrieb",
      hs_sender_email: "vertrieb@example.com",
    });
    const types = quote.associations.map((a) => a.types[0].associationTypeId);
    assert.deepEqual(types, [64, 67, 67, 67, 67, 67, 69]);

    const patches = find(api, "PATCH", "/crm/v3/objects/deals/77").map((c) => c.body.properties);
    assert.deepEqual(patches[0], { cpq_approval_status: "not_needed" });
    const deal = patches[1];
    assert.equal(deal.amount, "15319.44");
    assert.equal(find(api, "POST", "/crm/v3/objects/tasks").length, 0, "ohne Freigabe keine Aufgabe");
    const saved = JSON.parse(deal.cpq_configuration);
    assert.deepEqual(saved.config, defaultConfig());
    assert.equal(saved.dealLineItemIds.length, 5);

    assert.deepEqual(
      { status: created.status, n: created.lineItems, amount: created.amount, link: created.quoteLink, warnings: created.warnings },
      { status: "ready", n: 5, amount: 15319.44, link: "https://example.invalid/angebot", warnings: [] },
    );
  });

  it("die Summe der Line Items ergibt die Summen der Karte", async () => {
    const config = { ...defaultConfig(), quantities: { ac11: 12, ac22: 3, dc50: 1, dc150: 0, stand: 2 }, termMonths: 60, discountPercent: 10 };
    const api = fakeApi();
    await createQuote(api, "77", config, NOW);
    const lines = find(api, "POST", "/crm/v3/objects/line_items/batch/create")[0].body.inputs.map((l) => l.properties);
    const expected = calculate(config).totals;
    const sum = (list, f) => Math.round(list.reduce((t, l) => t + f(l), 0) * 100) / 100;
    const once = lines.filter((l) => !l.recurringbillingfrequency);
    const monthly = lines.filter((l) => l.recurringbillingfrequency);
    assert.equal(sum(once, (l) => l.price * l.quantity), expected.onceGross);
    assert.equal(sum(once, (l) => l.price * l.quantity * (1 - l.hs_discount_percentage / 100)), expected.onceNet);
    assert.equal(sum(monthly, (l) => l.price * l.quantity), expected.monthly);
    assert.ok(monthly.every((l) => l.hs_recurring_billing_period === "P60M" && l.hs_discount_percentage === undefined));
  });

  it("Position: Einzelpreis nach Regeln, Laufzeit nur bei laufenden, Rabatt nur bei einmaligen", () => {
    const config = { ...defaultConfig(), discountPercent: 5 };
    const { lines } = calculate(config);
    assert.deepEqual(lineItemProperties(lines.once[0], config, "501"), {
      name: "Wallbox AC 11 kW", hs_sku: "CPQ-HW-AC11", quantity: "8", price: "890", hs_product_id: "501", hs_discount_percentage: "5",
    });
    assert.deepEqual(lineItemProperties(lines.monthly[0], config, null), {
      name: "Software Betrieb", hs_sku: "CPQ-SW-BETRIEB", quantity: "8", price: "8.28",
      recurringbillingfrequency: "monthly", hs_recurring_billing_period: "P36M",
    });
  });

  it("rechnet auf dem Server neu und vertraut der Karte nicht", async () => {
    const api = fakeApi();
    const { created } = await createQuote(api, "77", { ...defaultConfig(), discountPercent: 99, discountReason: "Rahmenvertrag in Aussicht" }, NOW);
    assert.equal(created.discountPercent, 30);
    const blocked = fakeApi();
    const result = await createQuote(blocked, "77", { ...defaultConfig(), discountPercent: 20 }, NOW);
    assert.equal(result.ok, false);
    assert.match(result.error, /Begründung fehlt/);
    assert.equal(blocked.calls.length, 0, "ohne gültige Konfiguration kein Aufruf");
  });

  it("über der Rabattgrenze: Angebot bleibt Entwurf und wartet, wird nicht veröffentlicht", async () => {
    const api = fakeApi();
    const { created } = await createQuote(api, "77", { ...defaultConfig(), discountPercent: 14, discountReason: "Wettbewerbsangebot liegt vor" }, NOW);
    assert.equal(created.status, "waiting");
    assert.equal(find(api, "PATCH", "/crm/v3/objects/quotes/").length, 0);

    const task = find(api, "POST", "/crm/v3/objects/tasks")[0].body;
    assert.deepEqual(
      { subject: task.properties.hs_task_subject, status: task.properties.hs_task_status, prio: task.properties.hs_task_priority, owner: task.properties.hubspot_owner_id, due: task.properties.hs_timestamp },
      { subject: "Rabatt 14 % freigeben: Parkhaus Nordkai", status: "NOT_STARTED", prio: "HIGH", owner: "55", due: "2026-12-03T10:00:00.000Z" },
    );
    assert.match(task.properties.hs_task_body, /Begründung: Wettbewerbsangebot liegt vor/);
    assert.deepEqual(task.associations, [{ to: { id: "77" }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 216 }] }]);
    assert.deepEqual(
      { taskId: created.taskId, subject: created.taskSubject, approved: created.approved },
      { taskId: "8801", subject: "Rabatt 14 % freigeben: Parkhaus Nordkai", approved: false },
    );
    assert.deepEqual(find(api, "PATCH", "/crm/v3/objects/deals/77")[0].body.properties, { cpq_approval_status: "pending" });
  });

  it("lässt sich die Aufgabe nicht anlegen, wartet das Angebot trotzdem, mit Hinweis", async () => {
    const api = fakeApi({ fail: { "POST /crm/v3/objects/tasks": new ApiError(403, "kein Zugriff auf Aufgaben") } });
    const { created } = await createQuote(api, "77", { ...defaultConfig(), discountPercent: 14, discountReason: "Wettbewerbsangebot liegt vor" }, NOW);
    assert.deepEqual({ status: created.status, taskId: created.taskId }, { status: "waiting", taskId: null });
    assert.match(created.warnings[0], /kein Zugriff auf Aufgaben/);
  });

  it("fehlt das Feld für den Freigabestatus, bleibt alles andere stehen, mit Hinweis", async () => {
    const api = fakeApi();
    const patch = api.patch;
    api.patch = async (path, body) => {
      if (body.properties.cpq_approval_status) { await patch(path, body); throw new ApiError(400, "Property cpq_approval_status does not exist"); }
      return patch(path, body);
    };
    const { ok, created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(ok, true);
    assert.equal(created.status, "ready");
    assert.match(created.warnings[0], /Freigabestatus am Deal ließ sich nicht setzen/);
    const saved = JSON.parse(find(api, "PATCH", "/crm/v3/objects/deals/77")[1].body.properties.cpq_configuration);
    assert.equal(saved.created.warnings.length, 1, "der Hinweis ist mit gespeichert");
  });

  it("eine neue Version schließt die offene Freigabe-Aufgabe der alten", async () => {
    const saved = { v: 1, config: defaultConfig(), created: { version: 1, status: "waiting", taskId: "8700" }, dealLineItemIds: [] };
    const api = fakeApi({ saved });
    await createQuote(api, "77", defaultConfig(), NOW);
    const closed = find(api, "PATCH", "/crm/v3/objects/tasks/8700")[0].body.properties;
    assert.equal(closed.hs_task_status, "COMPLETED");
    assert.match(closed.hs_task_body, /Überholt/);
  });

  it("ohne Kontakt am Deal: Entwurf mit Hinweis", async () => {
    const api = fakeApi({ contacts: [] });
    const { created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(created.status, "draft");
    assert.match(created.warnings[0], /kein Kontakt/);
    assert.equal(find(api, "PATCH", "/crm/v3/objects/quotes/").length, 0);
  });

  it("lässt sich das Angebot nicht anlegen, bleiben Line Items und Betrag, mit Hinweis", async () => {
    const api = fakeApi({ fail: { "POST /crm/v3/objects/quotes": new ApiError(403, "kein Zugriff auf Angebote") } });
    const { ok, created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(ok, true);
    assert.equal(created.status, "none");
    assert.equal(created.lineItems, 5);
    assert.match(created.warnings[0], /kein Zugriff auf Angebote/);
    assert.equal(find(api, "PATCH", "/crm/v3/objects/deals/77").filter((c) => c.body.properties.amount).length, 1);
  });

  it("lässt sich das Angebot nicht veröffentlichen, bleibt es Entwurf", async () => {
    const api = fakeApi({ fail: { "PATCH /crm/v3/objects/quotes/": new ApiError(400, "Vorlage fehlt") } });
    const { created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(created.status, "draft");
    assert.match(created.warnings[0], /Vorlage fehlt/);
  });

  it("lehnt HubSpot das Veröffentlichen direkt nach dem Anlegen ab, folgt ein zweiter Versuch", async () => {
    const api = fakeApi();
    let refusals = 1;
    const patch = api.patch;
    api.patch = async (path, body) => {
      if (path.includes("/quotes/") && body.properties.hs_status === "APPROVAL_NOT_NEEDED" && refusals-- > 0) {
        await patch(path, body);
        throw new ApiError(400, "Validation Error: CPQ Quotes cannot be published on create.");
      }
      return patch(path, body);
    };
    const waits = [];
    const { created } = await createQuote(api, "77", defaultConfig(), NOW, async (ms) => waits.push(ms));
    assert.equal(created.status, "ready");
    assert.deepEqual(find(api, "PATCH", "/crm/v3/objects/quotes/").map((c) => c.body.properties.hs_status), ["APPROVAL_NOT_NEEDED", "DRAFT", "APPROVAL_NOT_NEEDED"]);
    assert.equal(waits.length, 1);
  });

  it("fehlende Produkte: Positionen entstehen trotzdem, mit Hinweis", async () => {
    const api = fakeApi({ skus: ["CPQ-HW-AC11"] });
    const { created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(created.lineItems, 5);
    assert.match(created.warnings[0], /4 von 5 Positionen sind nicht mit der Produktbibliothek verknüpft/);
  });

  it("eine Änderung ersetzt die Positionen am Deal und zählt die Version hoch", async () => {
    const saved = { v: 1, config: defaultConfig(), created: { version: 1 }, dealLineItemIds: ["11", "12"] };
    const api = fakeApi({ saved });
    const { created } = await createQuote(api, "77", defaultConfig(), NOW);
    assert.equal(created.version, 2);
    assert.match(created.title, /Version 2$/);
    assert.deepEqual(find(api, "POST", "/crm/v3/objects/line_items/batch/archive")[0].body.inputs, [{ id: "11" }, { id: "12" }]);
  });
});

describe("Freigeben", () => {
  const waiting = () => ({
    v: 1, config: { ...defaultConfig(), discountPercent: 14, discountReason: "Wettbewerbsangebot liegt vor" },
    created: { version: 1, title: "Ladeinfrastruktur Parkhaus Nordkai, Version 1", status: "waiting", quoteId: "4711", quoteLink: null, taskId: "8801", approved: false, warnings: [] },
    dealLineItemIds: ["1", "2"],
  });

  it("veröffentlicht das Angebot, erledigt die Aufgabe, setzt den Status und speichert", async () => {
    const api = fakeApi({ saved: waiting() });
    const { ok, created } = await approveQuote(api, "77", async () => {});
    assert.equal(ok, true);
    assert.deepEqual(
      { status: created.status, approved: created.approved, link: created.quoteLink, taskId: created.taskId },
      { status: "ready", approved: true, link: "https://example.invalid/angebot", taskId: "8801" },
    );
    assert.deepEqual(find(api, "PATCH", "/crm/v3/objects/quotes/4711")[0].body.properties, { hs_status: "APPROVAL_NOT_NEEDED" });
    assert.deepEqual(find(api, "PATCH", "/crm/v3/objects/tasks/8801")[0].body.properties, { hs_task_status: "COMPLETED" });
    const patches = find(api, "PATCH", "/crm/v3/objects/deals/77").map((c) => c.body.properties);
    assert.deepEqual(patches[0], { cpq_approval_status: "approved" });
    const saved = JSON.parse(patches[1].cpq_configuration);
    assert.equal(saved.created.status, "ready");
    assert.deepEqual(saved.dealLineItemIds, ["1", "2"], "der Rest des Gespeicherten bleibt");
    assert.equal(patches[1].amount, undefined, "der Betrag wird nicht angefasst");
  });

  it("ohne wartendes Angebot: Ablehnung, kein schreibender Aufruf", async () => {
    for (const saved of [null, { v: 1, config: defaultConfig(), created: { status: "ready", quoteId: "4711" } }]) {
      const api = fakeApi({ saved });
      const result = await approveQuote(api, "77", async () => {});
      assert.equal(result.ok, false);
      assert.match(result.error, /wartet kein Angebot/);
      assert.equal(api.calls.filter((c) => c.method !== "GET").length, 0);
    }
  });

  it("lässt sich das Angebot nicht veröffentlichen, bleibt alles beim Warten", async () => {
    const api = fakeApi({ saved: waiting(), fail: { "PATCH /crm/v3/objects/quotes/": new ApiError(400, "Kontakt fehlt") } });
    const result = await approveQuote(api, "77", async () => {});
    assert.equal(result.ok, false);
    assert.match(result.error, /Kontakt fehlt/);
    assert.equal(find(api, "PATCH", "/crm/v3/objects/tasks/").length, 0);
    assert.equal(find(api, "PATCH", "/crm/v3/objects/deals/").length, 0);
  });

  it("lässt sich die Aufgabe nicht erledigen, ist das Angebot trotzdem freigegeben, mit Hinweis", async () => {
    const api = fakeApi({ saved: waiting(), fail: { "PATCH /crm/v3/objects/tasks/": new ApiError(404, "Aufgabe gelöscht") } });
    const { created } = await approveQuote(api, "77", async () => {});
    assert.equal(created.status, "ready");
    assert.match(created.warnings[0], /Aufgabe gelöscht/);
  });
});

describe("Gebaute Functions", () => {
  const require = createRequire(import.meta.url);
  const load = (file) => require(`../src/app/functions/${file}`);

  it("jede exportiert main", () => {
    for (const file of ["CpqLoad.js", "CpqSetup.js", "CpqCreate.js", "CpqApprove.js"]) assert.equal(typeof load(file).main, "function");
  });

  it("ohne Token: Fehlerantwort statt Absturz", async () => {
    const before = process.env.PRIVATE_APP_ACCESS_TOKEN;
    delete process.env.PRIVATE_APP_ACCESS_TOKEN;
    const silent = console.error; console.error = () => {};
    try {
      const result = await load("CpqLoad.js").main({ propertiesToSend: { hs_object_id: "77" } });
      assert.equal(result.statusCode, 200);
      assert.equal(result.body.ok, false);
    } finally {
      console.error = silent;
      if (before !== undefined) process.env.PRIVATE_APP_ACCESS_TOKEN = before;
    }
  });

  it("schickt den Token nur an api.hubapi.com und gibt ihn nie zurück", async () => {
    const realFetch = globalThis.fetch;
    const seen = [];
    globalThis.fetch = async (url, init) => {
      seen.push({ url, auth: init.headers.Authorization });
      return { ok: false, status: 401, text: async () => JSON.stringify({ message: "abgelehnt" }) };
    };
    process.env.PRIVATE_APP_ACCESS_TOKEN = "test-token-123";
    const silent = console.error; const logged = []; console.error = (...a) => logged.push(a.join(" "));
    try {
      const result = await load("CpqCreate.js").main({
        propertiesToSend: { hs_object_id: "77" }, parameters: { config: defaultConfig() },
      });
      assert.equal(result.statusCode, 200);
      assert.equal(result.body.error, "abgelehnt");
      assert.ok(seen.length > 0 && seen.every((s) => s.url.startsWith("https://api.hubapi.com/")));
      assert.ok(!JSON.stringify(result).includes("test-token-123"));
      assert.ok(!logged.join(" ").includes("test-token-123"));
    } finally {
      console.error = silent; globalThis.fetch = realFetch; delete process.env.PRIVATE_APP_ACCESS_TOKEN;
    }
  });

  it("ohne Deal-ID von der Karte: Fehlerantwort", async () => {
    process.env.PRIVATE_APP_ACCESS_TOKEN = "test-token-123";
    const silent = console.error; console.error = () => {};
    try {
      const result = await load("CpqCreate.js").main({ parameters: { config: defaultConfig(), dealId: "1 OR 1" } });
      assert.equal(result.statusCode, 200);
      assert.match(result.body.error, /keine Deal-ID/);
    } finally { console.error = silent; delete process.env.PRIVATE_APP_ACCESS_TOKEN; }
  });
});
