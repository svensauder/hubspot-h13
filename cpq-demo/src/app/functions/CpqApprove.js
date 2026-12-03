// GENERIERT aus functions-src/approve.js. Nicht von Hand ändern: npm run build:functions
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// functions-src/approve.js
var approve_exports = {};
__export(approve_exports, {
  main: () => main
});
module.exports = __toCommonJS(approve_exports);

// functions-src/hubspot.js
var ApiError = class extends Error {
  constructor(status, message, path) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.path = path;
  }
};
function createApi(token, fetchImpl = globalThis.fetch) {
  if (!token) throw new Error("Der Function fehlt der Zugangstoken der App.");
  if (!fetchImpl) throw new Error("Die Laufzeit der Function kennt kein fetch.");
  const request = async (method, path, body) => {
    const response = await fetchImpl(`https://api.hubapi.com${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: body === void 0 ? void 0 : JSON.stringify(body)
    });
    if (response.status === 204) return null;
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const message = data?.message ?? `HTTP ${response.status}`;
      throw new ApiError(response.status, message, path);
    }
    return data;
  };
  return {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    patch: (path, body) => request("PATCH", path, body)
  };
}

// functions-src/entry.js
var dealIdOf = (context) => {
  const id = context?.propertiesToSend?.hs_object_id;
  if (!id || !/^\d+$/.test(String(id))) throw new Error("Die Karte hat keine Deal-ID \xFCbergeben.");
  return String(id);
};
var handler = (name, run) => async (context) => {
  try {
    const api = createApi(process.env.PRIVATE_APP_ACCESS_TOKEN);
    const body = await run({ api, context, dealId: () => dealIdOf(context) });
    return { statusCode: 200, body: { ok: true, ...body } };
  } catch (error) {
    console.error(`${name} fehlgeschlagen:`, error?.status ?? "", error?.path ?? "", error?.message);
    return { statusCode: 200, body: { ok: false, error: error?.message ?? "Unbekannter Fehler" } };
  }
};

// src/app/cards/cpq/catalog.js
var PRODUCTS = {
  ac11: {
    sku: "CPQ-HW-AC11",
    name: "Wallbox AC 11 kW",
    description: "Ein Ladepunkt, Wandmontage",
    group: "hardware",
    billing: "once",
    price: 890
  },
  ac22: {
    sku: "CPQ-HW-AC22",
    name: "Wallbox AC 22 kW",
    description: "Ein Ladepunkt, Wandmontage, schnelleres Laden",
    group: "hardware",
    billing: "once",
    price: 1190
  },
  dc50: {
    sku: "CPQ-HW-DC50",
    name: "Schnelllader DC 50 kW",
    description: "Ein Ladepunkt, Standger\xE4t",
    group: "hardware",
    billing: "once",
    price: 24900
  },
  dc150: {
    sku: "CPQ-HW-DC150",
    name: "Schnelllader DC 150 kW",
    description: "Ein Ladepunkt, Standger\xE4t, f\xFCr Durchgangsverkehr",
    group: "hardware",
    billing: "once",
    price: 58e3
  },
  stand: {
    sku: "CPQ-HW-STAND",
    name: "Standfu\xDF f\xFCr Wallbox",
    description: "F\xFCr Stellpl\xE4tze ohne Wand, h\xF6chstens einer pro Wallbox",
    group: "hardware",
    billing: "once",
    price: 240
  },
  controller: {
    sku: "CPQ-HW-CTRL",
    name: "Lastmanagement-Controller",
    description: "Verteilt die Anschlussleistung auf alle Ladepunkte",
    group: "hardware",
    billing: "once",
    price: 1450
  },
  installAc: {
    sku: "CPQ-SV-INST-AC",
    name: "Installation Wallbox",
    description: "Montage, Anschluss und Abnahme je Wallbox",
    group: "service",
    billing: "once",
    price: 380
  },
  installDc: {
    sku: "CPQ-SV-INST-DC",
    name: "Installation Schnelllader",
    description: "Montage, Anschluss und Abnahme je Schnelllader",
    group: "service",
    billing: "once",
    price: 2900
  },
  training: {
    sku: "CPQ-SV-TRAIN",
    name: "Betreiber-Schulung",
    description: "Ein halber Tag vor Ort f\xFCr das Team des Betreibers",
    group: "service",
    billing: "once",
    price: 690
  },
  editionBasis: {
    sku: "CPQ-SW-BASIS",
    name: "Software Basis",
    description: "\xDCberwachung und St\xF6rungsmeldung",
    group: "software",
    billing: "monthly",
    price: 4
  },
  editionBetrieb: {
    sku: "CPQ-SW-BETRIEB",
    name: "Software Betrieb",
    description: "Basis plus dynamisches Lastmanagement",
    group: "software",
    billing: "monthly",
    price: 9
  },
  editionFlotte: {
    sku: "CPQ-SW-FLOTTE",
    name: "Software Flotte",
    description: "Betrieb plus Fahrer-Abrechnung und Flottenberichte",
    group: "software",
    billing: "monthly",
    price: 14
  },
  modulePublic: {
    sku: "CPQ-SW-PUBLIC",
    name: "\xD6ffentliches Laden",
    description: "Abrechnung mit Fremdkunden per Ladekarte und App",
    group: "software",
    billing: "monthly",
    price: 6
  },
  modulePv: {
    sku: "CPQ-SW-PV",
    name: "Solar-\xDCberschussladen",
    description: "L\xE4dt bevorzugt mit eigenem Solarstrom",
    group: "software",
    billing: "monthly",
    price: 3
  },
  maintenanceBasis: {
    sku: "CPQ-SV-MAINT-BASIS",
    name: "Wartung Basis",
    description: "Fernwartung an Werktagen",
    group: "service",
    billing: "monthly",
    price: 5
  },
  maintenancePremium: {
    sku: "CPQ-SV-MAINT-PREMIUM",
    name: "Wartung Premium",
    description: "Fernwartung und Techniker vor Ort binnen 24 Stunden",
    group: "service",
    billing: "monthly",
    price: 12
  }
};

// src/app/cards/cpq/rules.js
var RULES = {
  // Höchstmengen je Position in der Karte.
  maxQuantity: { ac11: 99, ac22: 99, dc50: 20, dc150: 20 },
  // Pflicht: Controller ab dieser Zahl Ladepunkte, bei Schnellladern oder
  // ab Edition Betrieb.
  controller: {
    minChargePoints: 5,
    editions: ["betrieb", "flotte"]
  },
  // Pflicht: Schnelllader nur mit Installation und dieser Wartung.
  fastCharger: { maintenance: "premium" },
  // Abhängigkeit: Öffentliches Laden nur mit diesen Editionen.
  publicCharging: { editions: ["betrieb", "flotte"] },
  // Staffeln, aufsteigend. "from" ist die Mindestmenge, "rate" der Nachlass.
  // Wallboxen: zählt nur Wallboxen, gilt nur für Wallboxen.
  wallboxTiers: [
    { from: 10, rate: 0.05 },
    { from: 25, rate: 0.1 }
  ],
  // Software: zählt alle Ladepunkte, gilt für Edition und Module.
  softwareTiers: [
    { from: 20, rate: 0.1 },
    { from: 50, rate: 0.2 }
  ],
  // Laufzeit in Monaten und Nachlass auf Software und Wartung.
  terms: { 12: 0, 36: 0.08, 60: 0.15 },
  // Bundle: Edition ab Betrieb, Installation und Wartung Premium.
  bundle: {
    editions: ["betrieb", "flotte"],
    maintenance: "premium",
    rate: 0.05
  },
  // Rabatt in Prozent auf Einmalpreise.
  discount: { freeLimit: 10, max: 30, minReasonLength: 10 }
};

// functions-src/service.js
var CONFIG_PROPERTY = "cpq_configuration";
var APPROVAL_PROPERTY = "cpq_approval_status";
var CATALOG = Object.values(PRODUCTS);
var parseSaved = (raw) => {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved && typeof saved === "object" && saved.config ? saved : null;
  } catch {
    return null;
  }
};
var readQuoteLink = async (api, quoteId) => {
  const quote = await api.get(`/crm/v3/objects/quotes/${quoteId}?properties=hs_quote_link,hs_status`);
  return quote.properties?.hs_quote_link || null;
};
var FREE_DISCOUNT = RULES.discount.freeLimit;
async function setApprovalStatus(api, dealId, value, warnings) {
  try {
    await api.patch(`/crm/v3/objects/deals/${dealId}`, { properties: { [APPROVAL_PROPERTY]: value } });
  } catch (error) {
    warnings.push(`Der Freigabestatus am Deal lie\xDF sich nicht setzen: ${error.message}`);
  }
}
var pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function publishQuote(api, quoteId, wait) {
  const path = `/crm/v3/objects/quotes/${quoteId}`;
  const publish = () => api.patch(path, { properties: { hs_status: "APPROVAL_NOT_NEEDED" } });
  try {
    await publish();
  } catch (error) {
    if (!/published on create/i.test(error?.message ?? "")) throw error;
    await api.patch(path, { properties: { hs_status: "DRAFT" } });
    await wait(2500);
    await publish();
  }
}
async function approveQuote(api, dealId, wait = pause) {
  const deal = await api.get(`/crm/v3/objects/deals/${dealId}?properties=${CONFIG_PROPERTY}`);
  const saved = parseSaved(deal.properties?.[CONFIG_PROPERTY]);
  const waiting = saved?.created;
  if (!waiting || waiting.status !== "waiting" || !waiting.quoteId) {
    return { ok: false, error: "An diesem Deal wartet kein Angebot auf Freigabe." };
  }
  try {
    await publishQuote(api, waiting.quoteId, wait);
  } catch (error) {
    return { ok: false, error: `Das Angebot lie\xDF sich nicht ver\xF6ffentlichen: ${error.message}` };
  }
  const warnings = [];
  let quoteLink = null;
  try {
    quoteLink = await readQuoteLink(api, waiting.quoteId);
    if (!quoteLink) {
      await wait(1500);
      quoteLink = await readQuoteLink(api, waiting.quoteId);
    }
  } catch {
  }
  if (waiting.taskId) {
    try {
      await api.patch(`/crm/v3/objects/tasks/${waiting.taskId}`, { properties: { hs_task_status: "COMPLETED" } });
    } catch (error) {
      warnings.push(`Die Aufgabe lie\xDF sich nicht als erledigt markieren: ${error.message}`);
    }
  }
  await setApprovalStatus(api, dealId, "approved", warnings);
  const created = { ...waiting, status: "ready", approved: true, quoteLink, warnings };
  await api.patch(`/crm/v3/objects/deals/${dealId}`, {
    properties: { [CONFIG_PROPERTY]: JSON.stringify({ ...saved, created }) }
  });
  return { ok: true, created };
}

// functions-src/approve.js
var main = handler("cpq_approve", ({ api, dealId }) => approveQuote(api, dealId()));
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  main
});
