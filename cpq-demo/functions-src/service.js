// Was die Functions in HubSpot tun. Jede Funktion bekommt den API-Client
// hereingereicht und ist damit ohne HubSpot testbar.

import { PRODUCTS } from "../src/app/cards/cpq/catalog.js";
import { calculate } from "../src/app/cards/cpq/pricing.js";
import { RULES } from "../src/app/cards/cpq/rules.js";
import { ApiError } from "./hubspot.js";

export const CONFIG_PROPERTY = "cpq_configuration";
export const APPROVAL_PROPERTY = "cpq_approval_status";
export const PROPERTY_GROUP = "cpq_demo";

// Felder, die die Karte am Deal braucht. Interne Werte englisch,
// Beschriftungen deutsch, jedes Feld mit Beschreibung.
export const DEAL_PROPERTIES = [
  {
    name: CONFIG_PROPERTY,
    label: "CPQ-Konfiguration",
    description:
      "Gespeicherte Konfiguration der Karte „Angebot konfigurieren“ als JSON. Die Karte liest sie beim Öffnen, damit ein erstelltes Angebot später geändert werden kann. Nicht von Hand bearbeiten.",
    groupName: PROPERTY_GROUP,
    type: "string",
    fieldType: "textarea",
    formField: false,
  },
  {
    name: APPROVAL_PROPERTY,
    label: "CPQ-Freigabestatus",
    description:
      "Stand der Rabattfreigabe für das Angebot aus der Karte „Angebot konfigurieren“. Die Karte setzt den Wert beim Erstellen und beim Freigeben. Für Listen und Berichte nutzbar. Nicht von Hand ändern.",
    groupName: PROPERTY_GROUP,
    type: "enumeration",
    fieldType: "select",
    formField: false,
    options: [
      { label: "Keine Freigabe nötig", value: "not_needed", displayOrder: 0 },
      { label: "Wartet auf Freigabe", value: "pending", displayOrder: 1 },
      { label: "Freigegeben", value: "approved", displayOrder: 2 },
    ],
  },
];
const QUOTE_VALID_DAYS = 30;

// Zuordnungstypen von HubSpot.
const ASSOC = { lineItemToDeal: 20, quoteToDeal: 64, quoteToLineItem: 67, quoteToContact: 69, taskToDeal: 216 };
const assoc = (id, typeId) => ({
  to: { id: String(id) },
  types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: typeId }],
});

const CATALOG = Object.values(PRODUCTS);

const isStatus = (error, status) => error instanceof ApiError && error.status === status;

/* ---------- Einrichtung ---------- */

async function propertyExists(api, name) {
  try {
    await api.get(`/crm/v3/properties/deals/${name}`);
    return true;
  } catch (error) {
    if (isStatus(error, 404)) return false;
    throw error;
  }
}

async function missingProperties(api) {
  const present = await Promise.all(DEAL_PROPERTIES.map((p) => propertyExists(api, p.name)));
  return DEAL_PROPERTIES.filter((_, index) => !present[index]);
}

// Sucht die Demo-Produkte über ihre SKU. Die Suche verlangt Kleinbuchstaben.
export async function findProducts(api) {
  const found = await api.post("/crm/v3/objects/products/search", {
    filterGroups: [
      { filters: [{ propertyName: "hs_sku", operator: "IN", values: CATALOG.map((p) => p.sku.toLowerCase()) }] },
    ],
    properties: ["hs_sku"],
    limit: 100,
  });
  const bySku = {};
  for (const item of found?.results ?? []) {
    const sku = String(item.properties?.hs_sku ?? "").toUpperCase();
    if (sku && !bySku[sku]) bySku[sku] = item.id;
  }
  return bySku;
}

export async function setupStatus(api) {
  const [missing, products] = await Promise.all([missingProperties(api), findProducts(api)]);
  const productsFound = CATALOG.filter((p) => products[p.sku]).length;
  return {
    // Das Feld mit der Konfiguration: ohne es lässt sich nichts laden.
    propertyReady: !missing.some((p) => p.name === CONFIG_PROPERTY),
    missingProperties: missing.map((p) => p.label),
    productsFound,
    productsExpected: CATALOG.length,
    complete: missing.length === 0 && productsFound === CATALOG.length,
  };
}

// Legt fehlende Deal-Felder und Demo-Produkte an. Mehrfach aufrufbar.
export async function runSetup(api) {
  const done = { propertyCreated: false, productsCreated: 0 };

  const missingFields = await missingProperties(api);
  if (missingFields.length > 0) {
    try {
      await api.post("/crm/v3/properties/deals/groups", { name: PROPERTY_GROUP, label: "CPQ-Demo" });
    } catch (error) {
      if (!isStatus(error, 409)) throw error; // Gruppe gibt es schon.
    }
    for (const property of missingFields) await api.post("/crm/v3/properties/deals", property);
    done.propertyCreated = true;
  }

  const existing = await findProducts(api);
  const missing = CATALOG.filter((p) => !existing[p.sku]);
  if (missing.length > 0) {
    await api.post("/crm/v3/objects/products/batch/create", {
      inputs: missing.map((p) => ({
        properties: {
          name: p.name,
          description: `${p.description}. Erfundenes Beispielprodukt der CPQ-Demo.`,
          hs_sku: p.sku,
          price: String(p.price),
          ...(p.billing === "monthly" ? { recurringbillingfrequency: "monthly" } : {}),
        },
      })),
    });
    done.productsCreated = missing.length;
  }

  return {
    ...done,
    // Die Suche von HubSpot hinkt neuen Produkten einige Sekunden hinterher.
    // Nach erfolgreichem Anlegen gilt die Einrichtung deshalb als vollständig.
    setup: {
      propertyReady: true,
      missingProperties: [],
      productsFound: CATALOG.length,
      productsExpected: CATALOG.length,
      complete: true,
    },
  };
}

/* ---------- Laden ---------- */

const parseSaved = (raw) => {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved && typeof saved === "object" && saved.config ? saved : null;
  } catch {
    return null;
  }
};

export async function loadState(api, dealId) {
  const setup = await setupStatus(api);
  const properties = setup.propertyReady ? `${CONFIG_PROPERTY},dealname` : "dealname";
  const deal = await api.get(`/crm/v3/objects/deals/${dealId}?properties=${properties}`);
  const saved = parseSaved(deal.properties?.[CONFIG_PROPERTY]);
  let created = saved?.created ?? null;
  // Fehlte der Link beim Erstellen noch, wird er beim Öffnen nachgeladen.
  if (created?.status === "ready" && created.quoteId && !created.quoteLink) {
    try {
      created = { ...created, quoteLink: await readQuoteLink(api, created.quoteId) };
    } catch {
      // Ohne Link bleibt das Ergebnis trotzdem lesbar.
    }
  }
  return {
    setup,
    dealName: deal.properties?.dealname ?? "",
    config: saved?.config ?? null,
    created,
  };
}

/* ---------- Erstellen ---------- */

export const lineItemProperties = (line, config, productId) => ({
  name: line.name,
  hs_sku: line.sku,
  quantity: String(line.quantity),
  // Einzelpreis nach Staffel, Laufzeit und Bundle. Die Karte hat gerundet.
  price: String(line.unitPrice),
  ...(productId ? { hs_product_id: String(productId) } : {}),
  ...(line.billing === "monthly"
    ? { recurringbillingfrequency: "monthly", hs_recurring_billing_period: `P${config.termMonths}M` }
    : config.discountPercent > 0
      ? { hs_discount_percentage: String(config.discountPercent) }
      : {}),
});

const isoDate = (date) => date.toISOString().slice(0, 10);

// Absender des Angebots. HubSpot veröffentlicht nur mit Firma und E-Mail.
// Erfunden wie der Katalog; example.com ist für Beispiele reserviert.
export const QUOTE_SENDER = {
  hs_sender_company_name: "Beispiel Ladetechnik GmbH",
  hs_sender_firstname: "Demo",
  hs_sender_lastname: "Vertrieb",
  hs_sender_email: "vertrieb@example.com",
};

const readQuoteLink = async (api, quoteId) => {
  const quote = await api.get(`/crm/v3/objects/quotes/${quoteId}?properties=hs_quote_link,hs_status`);
  return quote.properties?.hs_quote_link || null;
};

const FREE_DISCOUNT = RULES.discount.freeLimit;

// Eigener Aufruf: Fehlt das Feld oder der Wert, bleibt alles andere stehen.
async function setApprovalStatus(api, dealId, value, warnings) {
  try {
    await api.patch(`/crm/v3/objects/deals/${dealId}`, { properties: { [APPROVAL_PROPERTY]: value } });
  } catch (error) {
    warnings.push(`Der Freigabestatus am Deal ließ sich nicht setzen: ${error.message}`);
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Veröffentlichen heißt: Status auf APPROVAL_NOT_NEEDED setzen. HubSpot lehnt
// das direkt nach dem Anlegen manchmal ab („cannot be published on create“).
// Dann den Entwurf ausdrücklich bestätigen, kurz warten und es einmal
// wiederholen.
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

export async function createQuote(api, dealId, inputConfig, now = new Date(), wait = pause) {
  const result = calculate(inputConfig);
  if (!result.canCreate) {
    return { ok: false, error: result.blockers.map((b) => b.text).join(" ") };
  }
  const { config } = result;
  const lines = [...result.lines.once, ...result.lines.monthly];
  const warnings = [];

  const deal = await api.get(
    `/crm/v3/objects/deals/${dealId}?properties=${CONFIG_PROPERTY},dealname,hubspot_owner_id&associations=contacts`,
  );
  const previous = parseSaved(deal.properties?.[CONFIG_PROPERTY]);
  const contactIds = [...new Set((deal.associations?.contacts?.results ?? []).map((c) => String(c.id)))];
  const products = await findProducts(api);
  const linked = lines.filter((line) => products[line.sku]).length;
  if (linked < lines.length) {
    warnings.push(
      `${lines.length - linked} von ${lines.length} Positionen sind nicht mit der Produktbibliothek verknüpft.`,
    );
  }

  // Die Positionen der vorigen Version am Deal ersetzen. Es sind nur die
  // Line Items, die diese Karte selbst angelegt hat.
  const oldIds = previous?.dealLineItemIds ?? [];
  if (oldIds.length > 0) {
    try {
      await api.post("/crm/v3/objects/line_items/batch/archive", { inputs: oldIds.map((id) => ({ id: String(id) })) });
    } catch (error) {
      warnings.push(`Alte Positionen ließen sich nicht entfernen: ${error.message}`);
    }
  }

  // Eine offene Freigabe-Aufgabe der vorigen Version gilt nicht mehr.
  if (previous?.created?.status === "waiting" && previous.created.taskId) {
    try {
      await api.patch(`/crm/v3/objects/tasks/${previous.created.taskId}`, {
        properties: {
          hs_task_status: "COMPLETED",
          hs_task_body: "Überholt: Die Konfiguration wurde geändert und ein neues Angebot erstellt.",
        },
      });
    } catch (error) {
      warnings.push(`Die alte Freigabe-Aufgabe ließ sich nicht schließen: ${error.message}`);
    }
  }

  const inputs = (associations) =>
    lines.map((line) => ({
      properties: lineItemProperties(line, config, products[line.sku]),
      ...(associations ? { associations } : {}),
    }));

  const dealLines = await api.post("/crm/v3/objects/line_items/batch/create", {
    inputs: inputs([assoc(dealId, ASSOC.lineItemToDeal)]),
  });
  const dealLineItemIds = (dealLines?.results ?? []).map((item) => item.id);

  // Ein Angebot braucht eigene Line Items; HubSpot rät davon ab, die des
  // Deals mitzuverwenden.
  const version = (previous?.created?.version ?? 0) + 1;
  const dealName = deal.properties?.dealname || "Deal";
  const title = `Ladeinfrastruktur ${dealName}, Version ${version}`;
  const expires = new Date(now.getTime() + QUOTE_VALID_DAYS * 24 * 60 * 60 * 1000);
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
        ...QUOTE_SENDER,
      },
      associations: [
        assoc(dealId, ASSOC.quoteToDeal),
        ...(quoteLines?.results ?? []).map((item) => assoc(item.id, ASSOC.quoteToLineItem)),
        ...contactIds.map((id) => assoc(id, ASSOC.quoteToContact)),
      ],
    });
    quoteId = quote.id;
    status = "draft";
  } catch (error) {
    warnings.push(`Das Angebot ließ sich nicht anlegen: ${error.message}`);
  }

  // Veröffentlichen, wenn keine Freigabe nötig ist. HubSpot verlangt dafür
  // einen Kontakt am Angebot.
  let taskId = null;
  let taskSubject = null;
  if (quoteId && result.approval.needed) {
    status = "waiting";
    if (contactIds.length === 0) {
      warnings.push("Am Deal hängt kein Kontakt. Ohne Kontakt lässt sich das Angebot nach der Freigabe nicht veröffentlichen.");
    }
    taskSubject = `Rabatt ${config.discountPercent} % freigeben: ${dealName}`;
    try {
      const ownerId = deal.properties?.hubspot_owner_id;
      const task = await api.post("/crm/v3/objects/tasks", {
        properties: {
          hs_task_subject: taskSubject,
          hs_task_body: `Angebot „${title}“ wartet auf Freigabe. Rabatt ${config.discountPercent} % auf Einmalpreise, frei sind ${FREE_DISCOUNT} %. Begründung: ${config.discountReason}`,
          hs_task_status: "NOT_STARTED",
          hs_task_priority: "HIGH",
          hs_task_type: "TODO",
          hs_timestamp: now.toISOString(),
          ...(ownerId ? { hubspot_owner_id: String(ownerId) } : {}),
        },
        associations: [assoc(dealId, ASSOC.taskToDeal)],
      });
      taskId = task.id;
    } catch (error) {
      taskSubject = null;
      warnings.push(`Die Aufgabe für die Freigabe ließ sich nicht anlegen: ${error.message}`);
    }
  } else if (quoteId && contactIds.length === 0) {
    warnings.push("Am Deal hängt kein Kontakt. Das Angebot bleibt deshalb ein Entwurf.");
  } else if (quoteId) {
    try {
      await publishQuote(api, quoteId, wait);
      quoteLink = await readQuoteLink(api, quoteId);
      if (!quoteLink) {
        // HubSpot trägt den Link kurz nach dem Veröffentlichen ein.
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
    status, // none | draft | waiting | ready
    quoteId,
    quoteLink,
    lineItems: dealLineItemIds.length,
    amount: result.totals.contractValue,
    termMonths: config.termMonths,
    discountPercent: config.discountPercent,
    taskId,
    taskSubject,
    approved: false,
    warnings,
  };

  // Der Status zuerst, damit ein Hinweis dazu mit gespeichert wird.
  await setApprovalStatus(api, dealId, status === "waiting" ? "pending" : "not_needed", warnings);
  await api.patch(`/crm/v3/objects/deals/${dealId}`, {
    properties: {
      amount: String(result.totals.contractValue),
      [CONFIG_PROPERTY]: JSON.stringify({ v: 1, config, created, dealLineItemIds }),
    },
  });

  return { ok: true, created };
}

/* ---------- Freigabe ---------- */

// Gibt das wartende Angebot frei: veröffentlichen, Aufgabe erledigen, Status
// am Deal setzen. In der Demo spielt der Nutzer selbst die Vertriebsleitung;
// eine echte Freigabe bräuchte eine Prüfung, wer klickt.
export async function approveQuote(api, dealId, wait = pause) {
  const deal = await api.get(`/crm/v3/objects/deals/${dealId}?properties=${CONFIG_PROPERTY}`);
  const saved = parseSaved(deal.properties?.[CONFIG_PROPERTY]);
  const waiting = saved?.created;
  if (!waiting || waiting.status !== "waiting" || !waiting.quoteId) {
    return { ok: false, error: "An diesem Deal wartet kein Angebot auf Freigabe." };
  }

  try {
    await publishQuote(api, waiting.quoteId, wait);
  } catch (error) {
    return { ok: false, error: `Das Angebot ließ sich nicht veröffentlichen: ${error.message}` };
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
    // Der Link wird beim nächsten Öffnen nachgeladen.
  }
  if (waiting.taskId) {
    try {
      await api.patch(`/crm/v3/objects/tasks/${waiting.taskId}`, { properties: { hs_task_status: "COMPLETED" } });
    } catch (error) {
      warnings.push(`Die Aufgabe ließ sich nicht als erledigt markieren: ${error.message}`);
    }
  }

  await setApprovalStatus(api, dealId, "approved", warnings);
  const created = { ...waiting, status: "ready", approved: true, quoteLink, warnings };
  await api.patch(`/crm/v3/objects/deals/${dealId}`, {
    properties: { [CONFIG_PROPERTY]: JSON.stringify({ ...saved, created }) },
  });
  return { ok: true, created };
}
