// GENERIERT aus functions-src/load.js. Nicht von Hand ändern: npm run build:functions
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

// functions-src/load.js
var load_exports = {};
__export(load_exports, {
  main: () => main
});
module.exports = __toCommonJS(load_exports);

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

// functions-src/service.js
var CONFIG_PROPERTY = "cpq_configuration";
var CATALOG = Object.values(PRODUCTS);
var isStatus = (error, status) => error instanceof ApiError && error.status === status;
async function propertyExists(api) {
  try {
    await api.get(`/crm/v3/properties/deals/${CONFIG_PROPERTY}`);
    return true;
  } catch (error) {
    if (isStatus(error, 404)) return false;
    throw error;
  }
}
async function findProducts(api) {
  const found = await api.post("/crm/v3/objects/products/search", {
    filterGroups: [
      { filters: [{ propertyName: "hs_sku", operator: "IN", values: CATALOG.map((p) => p.sku.toLowerCase()) }] }
    ],
    properties: ["hs_sku"],
    limit: 100
  });
  const bySku = {};
  for (const item of found?.results ?? []) {
    const sku = String(item.properties?.hs_sku ?? "").toUpperCase();
    if (sku && !bySku[sku]) bySku[sku] = item.id;
  }
  return bySku;
}
async function setupStatus(api) {
  const [propertyReady, products] = await Promise.all([propertyExists(api), findProducts(api)]);
  const productsFound = CATALOG.filter((p) => products[p.sku]).length;
  return {
    propertyReady,
    productsFound,
    productsExpected: CATALOG.length,
    complete: propertyReady && productsFound === CATALOG.length
  };
}
var parseSaved = (raw) => {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved && typeof saved === "object" && saved.config ? saved : null;
  } catch {
    return null;
  }
};
async function loadState(api, dealId) {
  const setup = await setupStatus(api);
  const properties = setup.propertyReady ? `${CONFIG_PROPERTY},dealname` : "dealname";
  const deal = await api.get(`/crm/v3/objects/deals/${dealId}?properties=${properties}`);
  const saved = parseSaved(deal.properties?.[CONFIG_PROPERTY]);
  let created = saved?.created ?? null;
  if (created?.status === "ready" && created.quoteId && !created.quoteLink) {
    try {
      created = { ...created, quoteLink: await readQuoteLink(api, created.quoteId) };
    } catch {
    }
  }
  return {
    setup,
    dealName: deal.properties?.dealname ?? "",
    config: saved?.config ?? null,
    created
  };
}
var readQuoteLink = async (api, quoteId) => {
  const quote = await api.get(`/crm/v3/objects/quotes/${quoteId}?properties=hs_quote_link,hs_status`);
  return quote.properties?.hs_quote_link || null;
};

// functions-src/load.js
var main = handler("cpq_load", ({ api, dealId }) => loadState(api, dealId()));
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  main
});
