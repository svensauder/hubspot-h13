// GENERIERT aus functions-src/create.js. Nicht von Hand ändern: npm run build:functions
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

// functions-src/create.js
var create_exports = {};
__export(create_exports, {
  main: () => main
});
module.exports = __toCommonJS(create_exports);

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
var EDITIONS = {
  basis: "editionBasis",
  betrieb: "editionBetrieb",
  flotte: "editionFlotte"
};
var MODULES = {
  public: "modulePublic",
  pv: "modulePv"
};
var MAINTENANCE = {
  none: null,
  basis: "maintenanceBasis",
  premium: "maintenancePremium"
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

// src/app/cards/cpq/pricing.js
var defaultConfig = () => ({
  quantities: { ac11: 8, ac22: 0, dc50: 0, dc150: 0, stand: 0 },
  edition: "betrieb",
  modules: { public: false, pv: false },
  installation: true,
  maintenance: "basis",
  training: false,
  termMonths: 36,
  discountPercent: 0,
  discountReason: ""
});
var round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
var toInt = (value, min, max) => {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
};
var percentText = (rate) => `${(rate * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
var pickOption = (value, options, fallback, field) => {
  if (value === void 0 || value === null) return fallback;
  if (!Object.prototype.hasOwnProperty.call(options, String(value))) {
    throw new RangeError(`Unbekannter Wert f\xFCr ${field}: ${value}`);
  }
  return value;
};
var tierRate = (tiers, count) => tiers.reduce((rate, tier) => count >= tier.from ? tier.rate : rate, 0);
var nextTier = (tiers, count) => {
  const next = tiers.find((tier) => count < tier.from);
  return next ? { ...next, missing: next.from - count } : null;
};
function normalizeConfig(input = {}) {
  const base = defaultConfig();
  const q = input.quantities ?? {};
  const max = RULES.maxQuantity;
  const quantities = {
    ac11: toInt(q.ac11 ?? 0, 0, max.ac11),
    ac22: toInt(q.ac22 ?? 0, 0, max.ac22),
    dc50: toInt(q.dc50 ?? 0, 0, max.dc50),
    dc150: toInt(q.dc150 ?? 0, 0, max.dc150)
  };
  quantities.stand = toInt(q.stand ?? 0, 0, quantities.ac11 + quantities.ac22);
  const termMonths = Number(
    pickOption(input.termMonths, RULES.terms, base.termMonths, "Laufzeit")
  );
  return {
    quantities,
    edition: pickOption(input.edition, EDITIONS, base.edition, "Edition"),
    modules: {
      public: Boolean(input.modules?.public),
      pv: Boolean(input.modules?.pv)
    },
    installation: input.installation === void 0 ? base.installation : Boolean(input.installation),
    maintenance: pickOption(input.maintenance, MAINTENANCE, base.maintenance, "Wartung"),
    training: Boolean(input.training),
    termMonths,
    discountPercent: toInt(input.discountPercent ?? 0, 0, RULES.discount.max),
    discountReason: String(input.discountReason ?? "")
  };
}
function calculate(input) {
  const config = normalizeConfig(input);
  const q = config.quantities;
  const wallboxes = q.ac11 + q.ac22;
  const fastChargers = q.dc50 + q.dc150;
  const chargePoints = wallboxes + fastChargers;
  const hasPoints = chargePoints > 0;
  const hasFastChargers = fastChargers > 0;
  const controllerReasons = [];
  if (chargePoints >= RULES.controller.minChargePoints) {
    controllerReasons.push(`ab ${RULES.controller.minChargePoints} Ladepunkten Pflicht`);
  }
  if (hasFastChargers) controllerReasons.push("bei Schnellladern Pflicht");
  if (RULES.controller.editions.includes(config.edition)) {
    controllerReasons.push("Voraussetzung f\xFCr dynamisches Lastmanagement");
  }
  const controller = hasPoints && controllerReasons.length > 0;
  const installation = hasPoints && (config.installation || hasFastChargers);
  const maintenance = hasFastChargers ? RULES.fastCharger.maintenance : config.maintenance;
  const publicLocked = !RULES.publicCharging.editions.includes(config.edition);
  const pvLocked = hasFastChargers;
  const modulePublic = config.modules.public && !publicLocked;
  const modulePv = config.modules.pv && !pvLocked;
  const wallboxRate = tierRate(RULES.wallboxTiers, wallboxes);
  const softwareRate = tierRate(RULES.softwareTiers, chargePoints);
  const termRate = RULES.terms[config.termMonths];
  const bundle = hasPoints && RULES.bundle.editions.includes(config.edition) && maintenance === RULES.bundle.maintenance && installation;
  const bundleRate = bundle ? RULES.bundle.rate : 0;
  const softwareFactor = (1 - softwareRate) * (1 - termRate) * (1 - bundleRate);
  const maintenanceFactor = (1 - termRate) * (1 - bundleRate);
  const once = [];
  const monthly = [];
  const addLine = (key, quantity, factor = 1, note = null) => {
    if (quantity <= 0) return;
    const product = PRODUCTS[key];
    const unitPrice = round2(product.price * factor);
    (product.billing === "once" ? once : monthly).push({
      key,
      sku: product.sku,
      name: product.name,
      group: product.group,
      billing: product.billing,
      quantity,
      listPrice: product.price,
      unitPrice,
      discountRate: Math.round((1 - factor) * 1e4) / 1e4,
      total: round2(unitPrice * quantity),
      note
    });
  };
  addLine("ac11", q.ac11, 1 - wallboxRate);
  addLine("ac22", q.ac22, 1 - wallboxRate);
  addLine("dc50", q.dc50);
  addLine("dc150", q.dc150);
  addLine("stand", q.stand);
  if (controller) addLine("controller", 1, 1, "automatisch erg\xE4nzt");
  if (installation) {
    addLine("installAc", wallboxes);
    addLine("installDc", fastChargers);
  }
  if (config.training && hasPoints) addLine("training", 1);
  if (hasPoints) {
    addLine(EDITIONS[config.edition], chargePoints, softwareFactor);
    if (modulePublic) addLine(MODULES.public, chargePoints, softwareFactor);
    if (modulePv) addLine(MODULES.pv, chargePoints, softwareFactor);
    if (MAINTENANCE[maintenance]) {
      addLine(MAINTENANCE[maintenance], chargePoints, maintenanceFactor);
    }
  }
  const sum = (lines, field) => round2(lines.reduce((total, line) => total + (field === "list" ? line.listPrice * line.quantity : line.total), 0));
  const onceGross = sum(once);
  const discountAmount = round2(onceGross * config.discountPercent / 100);
  const onceNet = round2(onceGross - discountAmount);
  const monthlyTotal = sum(monthly);
  const contractValue = round2(onceNet + monthlyTotal * config.termMonths);
  const listOnce = sum(once, "list");
  const listMonthly = sum(monthly, "list");
  const listContractValue = round2(listOnce + listMonthly * config.termMonths);
  const needsApproval = config.discountPercent > RULES.discount.freeLimit;
  const reasonOk = config.discountReason.trim().length >= RULES.discount.minReasonLength;
  const appliedRules = [];
  const rule = (id, type, level, text) => appliedRules.push({ id, type, level, text });
  if (controller) {
    rule(
      "controller_required",
      "Pflicht",
      "info",
      `Lastmanagement-Controller erg\xE4nzt: ${controllerReasons.join(", ")}.`
    );
  }
  if (hasFastChargers) {
    rule(
      "fast_charger_service",
      "Pflicht",
      "info",
      "Schnelllader im Angebot: Installation und Wartung Premium sind fest gesetzt."
    );
  }
  if (pvLocked) {
    rule(
      "pv_excluded",
      "Ausschluss",
      "muted",
      "Solar-\xDCberschussladen ist mit Schnellladern nicht kombinierbar."
    );
  }
  if (hasPoints && publicLocked) {
    rule(
      "public_needs_edition",
      "Abh\xE4ngigkeit",
      "muted",
      "\xD6ffentliches Laden setzt die Edition Betrieb oder Flotte voraus."
    );
  }
  if (wallboxRate) {
    rule(
      "wallbox_tier",
      "Staffel",
      "ok",
      `${percentText(wallboxRate)} Mengenrabatt auf ${wallboxes} Wallboxen.`
    );
  }
  if (softwareRate) {
    rule(
      "software_tier",
      "Staffel",
      "ok",
      `${percentText(softwareRate)} Mengenrabatt auf Software bei ${chargePoints} Ladepunkten.`
    );
  }
  if (hasPoints && termRate) {
    rule(
      "term",
      "Laufzeit",
      "ok",
      `${percentText(termRate)} Nachlass auf laufende Preise bei ${config.termMonths} Monaten.`
    );
  }
  if (bundle) {
    rule(
      "bundle",
      "Bundle",
      "ok",
      `Rundum-Paket aktiv: ${percentText(RULES.bundle.rate)} auf alle laufenden Preise.`
    );
  }
  if (config.discountPercent > 0) {
    const limit = RULES.discount.freeLimit;
    rule(
      "discount",
      "Rabatt",
      needsApproval ? "warning" : "ok",
      needsApproval ? `${config.discountPercent} % auf Einmalpreise, \xFCber der Grenze von ${limit} %: Freigabe n\xF6tig.` : `${config.discountPercent} % auf Einmalpreise, innerhalb der Grenze von ${limit} %.`
    );
  }
  const blockers = [];
  if (!hasPoints) blockers.push({ id: "no_charge_points", text: "W\xE4hle mindestens einen Ladepunkt." });
  if (needsApproval && !reasonOk) {
    blockers.push({
      id: "reason_missing",
      text: `Begr\xFCndung fehlt (mindestens ${RULES.discount.minReasonLength} Zeichen).`
    });
  }
  return {
    config,
    counts: { wallboxes, fastChargers, chargePoints },
    // Was nach den Regeln tatsächlich gilt, auch wenn die Auswahl abweicht.
    effective: { controller, installation, maintenance, modulePublic, modulePv, bundle },
    // Was die Karte sperrt oder fest setzt.
    locks: {
      modulePublic: publicLocked,
      modulePv: pvLocked,
      installationForced: hasFastChargers,
      maintenanceForced: hasFastChargers,
      standAvailable: wallboxes > 0
    },
    controllerReasons,
    rates: { wallbox: wallboxRate, software: softwareRate, term: termRate, bundle: bundleRate },
    progress: {
      wallbox: nextTier(RULES.wallboxTiers, wallboxes),
      software: nextTier(RULES.softwareTiers, chargePoints)
    },
    lines: { once, monthly },
    totals: {
      onceGross,
      discountAmount,
      onceNet,
      monthly: monthlyTotal,
      contractValue,
      listOnce,
      listMonthly,
      listContractValue,
      savings: round2(listContractValue - contractValue)
    },
    appliedRules,
    approval: { needed: needsApproval, reasonOk },
    blockers,
    canCreate: blockers.length === 0
  };
}

// functions-src/service.js
var CONFIG_PROPERTY = "cpq_configuration";
var APPROVAL_PROPERTY = "cpq_approval_status";
var QUOTE_VALID_DAYS = 30;
var ASSOC = { lineItemToDeal: 20, quoteToDeal: 64, quoteToLineItem: 67, quoteToContact: 69, taskToDeal: 216 };
var assoc = (id, typeId) => ({
  to: { id: String(id) },
  types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: typeId }]
});
var CATALOG = Object.values(PRODUCTS);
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
var parseSaved = (raw) => {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved && typeof saved === "object" && saved.config ? saved : null;
  } catch {
    return null;
  }
};
var lineItemProperties = (line, config, productId) => ({
  name: line.name,
  hs_sku: line.sku,
  quantity: String(line.quantity),
  // Einzelpreis nach Staffel, Laufzeit und Bundle. Die Karte hat gerundet.
  price: String(line.unitPrice),
  ...productId ? { hs_product_id: String(productId) } : {},
  ...line.billing === "monthly" ? { recurringbillingfrequency: "monthly", hs_recurring_billing_period: `P${config.termMonths}M` } : config.discountPercent > 0 ? { hs_discount_percentage: String(config.discountPercent) } : {}
});
var isoDate = (date) => date.toISOString().slice(0, 10);
var QUOTE_SENDER = {
  hs_sender_company_name: "Beispiel Ladetechnik GmbH",
  hs_sender_firstname: "Demo",
  hs_sender_lastname: "Vertrieb",
  hs_sender_email: "vertrieb@example.com"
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
async function createQuote(api, dealId, inputConfig, now = /* @__PURE__ */ new Date(), wait = pause) {
  const result = calculate(inputConfig);
  if (!result.canCreate) {
    return { ok: false, error: result.blockers.map((b) => b.text).join(" ") };
  }
  const { config } = result;
  const lines = [...result.lines.once, ...result.lines.monthly];
  const warnings = [];
  const deal = await api.get(
    `/crm/v3/objects/deals/${dealId}?properties=${CONFIG_PROPERTY},dealname,hubspot_owner_id&associations=contacts`
  );
  const previous = parseSaved(deal.properties?.[CONFIG_PROPERTY]);
  const contactIds = [...new Set((deal.associations?.contacts?.results ?? []).map((c) => String(c.id)))];
  const products = await findProducts(api);
  const linked = lines.filter((line) => products[line.sku]).length;
  if (linked < lines.length) {
    warnings.push(
      `${lines.length - linked} von ${lines.length} Positionen sind nicht mit der Produktbibliothek verkn\xFCpft.`
    );
  }
  const oldIds = previous?.dealLineItemIds ?? [];
  if (oldIds.length > 0) {
    try {
      await api.post("/crm/v3/objects/line_items/batch/archive", { inputs: oldIds.map((id) => ({ id: String(id) })) });
    } catch (error) {
      warnings.push(`Alte Positionen lie\xDFen sich nicht entfernen: ${error.message}`);
    }
  }
  if (previous?.created?.status === "waiting" && previous.created.taskId) {
    try {
      await api.patch(`/crm/v3/objects/tasks/${previous.created.taskId}`, {
        properties: {
          hs_task_status: "COMPLETED",
          hs_task_body: "\xDCberholt: Die Konfiguration wurde ge\xE4ndert und ein neues Angebot erstellt."
        }
      });
    } catch (error) {
      warnings.push(`Die alte Freigabe-Aufgabe lie\xDF sich nicht schlie\xDFen: ${error.message}`);
    }
  }
  const inputs = (associations) => lines.map((line) => ({
    properties: lineItemProperties(line, config, products[line.sku]),
    ...associations ? { associations } : {}
  }));
  const dealLines = await api.post("/crm/v3/objects/line_items/batch/create", {
    inputs: inputs([assoc(dealId, ASSOC.lineItemToDeal)])
  });
  const dealLineItemIds = (dealLines?.results ?? []).map((item) => item.id);
  const version = (previous?.created?.version ?? 0) + 1;
  const dealName = deal.properties?.dealname || "Deal";
  const title = `Ladeinfrastruktur ${dealName}, Version ${version}`;
  const expires = new Date(now.getTime() + QUOTE_VALID_DAYS * 24 * 60 * 60 * 1e3);
  let quoteId = null;
  let quoteLink = null;
  let status = "none";
  try {
    const quoteLines = await api.post("/crm/v3/objects/line_items/batch/create", { inputs: inputs(null) });
    const quote = await api.post("/crm/v3/objects/quotes", {
      properties: {
        hs_title: title,
        hs_expiration_date: isoDate(expires),
        hs_template_type: "CPQ_QUOTE",
        hs_status: "DRAFT",
        ...QUOTE_SENDER
      },
      associations: [
        assoc(dealId, ASSOC.quoteToDeal),
        ...(quoteLines?.results ?? []).map((item) => assoc(item.id, ASSOC.quoteToLineItem)),
        ...contactIds.map((id) => assoc(id, ASSOC.quoteToContact))
      ]
    });
    quoteId = quote.id;
    status = "draft";
  } catch (error) {
    warnings.push(`Das Angebot lie\xDF sich nicht anlegen: ${error.message}`);
  }
  let taskId = null;
  let taskSubject = null;
  if (quoteId && result.approval.needed) {
    status = "waiting";
    if (contactIds.length === 0) {
      warnings.push("Am Deal h\xE4ngt kein Kontakt. Ohne Kontakt l\xE4sst sich das Angebot nach der Freigabe nicht ver\xF6ffentlichen.");
    }
    taskSubject = `Rabatt ${config.discountPercent} % freigeben: ${dealName}`;
    try {
      const ownerId = deal.properties?.hubspot_owner_id;
      const task = await api.post("/crm/v3/objects/tasks", {
        properties: {
          hs_task_subject: taskSubject,
          hs_task_body: `Angebot \u201E${title}\u201C wartet auf Freigabe. Rabatt ${config.discountPercent} % auf Einmalpreise, frei sind ${FREE_DISCOUNT} %. Begr\xFCndung: ${config.discountReason}`,
          hs_task_status: "NOT_STARTED",
          hs_task_priority: "HIGH",
          hs_task_type: "TODO",
          hs_timestamp: now.toISOString(),
          ...ownerId ? { hubspot_owner_id: String(ownerId) } : {}
        },
        associations: [assoc(dealId, ASSOC.taskToDeal)]
      });
      taskId = task.id;
    } catch (error) {
      taskSubject = null;
      warnings.push(`Die Aufgabe f\xFCr die Freigabe lie\xDF sich nicht anlegen: ${error.message}`);
    }
  } else if (quoteId && contactIds.length === 0) {
    warnings.push("Am Deal h\xE4ngt kein Kontakt. Das Angebot bleibt deshalb ein Entwurf.");
  } else if (quoteId) {
    try {
      await publishQuote(api, quoteId, wait);
      quoteLink = await readQuoteLink(api, quoteId);
      if (!quoteLink) {
        await wait(1500);
        quoteLink = await readQuoteLink(api, quoteId);
      }
      status = "ready";
    } catch (error) {
      warnings.push(`Das Angebot bleibt ein Entwurf: ${error.message}`);
    }
  }
  const created = {
    version,
    title,
    status,
    // none | draft | waiting | ready
    quoteId,
    quoteLink,
    lineItems: dealLineItemIds.length,
    amount: result.totals.contractValue,
    termMonths: config.termMonths,
    discountPercent: config.discountPercent,
    taskId,
    taskSubject,
    approved: false,
    warnings
  };
  await setApprovalStatus(api, dealId, status === "waiting" ? "pending" : "not_needed", warnings);
  await api.patch(`/crm/v3/objects/deals/${dealId}`, {
    properties: {
      amount: String(result.totals.contractValue),
      [CONFIG_PROPERTY]: JSON.stringify({ v: 1, config, created, dealLineItemIds })
    }
  });
  return { ok: true, created };
}

// functions-src/create.js
var main = handler(
  "cpq_create",
  ({ api, context, dealId }) => createQuote(api, dealId(), context?.parameters?.config ?? {})
);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  main
});
