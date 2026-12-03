// Preisrechnung als reine Funktion: Konfiguration rein, Positionen, Summen
// und angewendete Regeln raus. Kein Zugriff auf HubSpot, keine Uhr, kein
// Zufall. Karte und Function nutzen dieselbe Datei.

import { PRODUCTS, EDITIONS, MODULES, MAINTENANCE } from "./catalog.js";
import { RULES } from "./rules.js";

// Ausgangszustand der Karte: eine sinnvolle Konfiguration mit Preis.
export const defaultConfig = () => ({
  quantities: { ac11: 8, ac22: 0, dc50: 0, dc150: 0, stand: 0 },
  edition: "betrieb",
  modules: { public: false, pv: false },
  installation: true,
  maintenance: "basis",
  training: false,
  termMonths: 36,
  discountPercent: 0,
  discountReason: "",
});

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const toInt = (value, min, max) => {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
};

const percentText = (rate) =>
  `${(rate * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

const pickOption = (value, options, fallback, field) => {
  if (value === undefined || value === null) return fallback;
  if (!Object.prototype.hasOwnProperty.call(options, String(value))) {
    throw new RangeError(`Unbekannter Wert für ${field}: ${value}`);
  }
  return value;
};

// Höchster erreichter Satz einer Staffel, sonst 0.
export const tierRate = (tiers, count) =>
  tiers.reduce((rate, tier) => (count >= tier.from ? tier.rate : rate), 0);

// Nächste Stufe einer Staffel für den Fortschrittsbalken, sonst null.
export const nextTier = (tiers, count) => {
  const next = tiers.find((tier) => count < tier.from);
  return next ? { ...next, missing: next.from - count } : null;
};

// Bringt eine beliebige Eingabe in eine gültige Konfiguration. Mengen werden
// begrenzt, unbekannte Auswahlwerte führen zu einem Fehler. Die Function
// vertraut der Karte nicht und ruft das vor jeder Rechnung auf.
export function normalizeConfig(input = {}) {
  const base = defaultConfig();
  const q = input.quantities ?? {};
  const max = RULES.maxQuantity;
  const quantities = {
    ac11: toInt(q.ac11 ?? 0, 0, max.ac11),
    ac22: toInt(q.ac22 ?? 0, 0, max.ac22),
    dc50: toInt(q.dc50 ?? 0, 0, max.dc50),
    dc150: toInt(q.dc150 ?? 0, 0, max.dc150),
  };
  // Abhängigkeit: höchstens ein Standfuß pro Wallbox.
  quantities.stand = toInt(q.stand ?? 0, 0, quantities.ac11 + quantities.ac22);

  const termMonths = Number(
    pickOption(input.termMonths, RULES.terms, base.termMonths, "Laufzeit"),
  );

  return {
    quantities,
    edition: pickOption(input.edition, EDITIONS, base.edition, "Edition"),
    modules: {
      public: Boolean(input.modules?.public),
      pv: Boolean(input.modules?.pv),
    },
    installation: input.installation === undefined ? base.installation : Boolean(input.installation),
    maintenance: pickOption(input.maintenance, MAINTENANCE, base.maintenance, "Wartung"),
    training: Boolean(input.training),
    termMonths,
    discountPercent: toInt(input.discountPercent ?? 0, 0, RULES.discount.max),
    discountReason: String(input.discountReason ?? ""),
  };
}

export function calculate(input) {
  const config = normalizeConfig(input);
  const q = config.quantities;

  const wallboxes = q.ac11 + q.ac22;
  const fastChargers = q.dc50 + q.dc150;
  const chargePoints = wallboxes + fastChargers;
  const hasPoints = chargePoints > 0;
  const hasFastChargers = fastChargers > 0;

  // Pflicht: Controller.
  const controllerReasons = [];
  if (chargePoints >= RULES.controller.minChargePoints) {
    controllerReasons.push(`ab ${RULES.controller.minChargePoints} Ladepunkten Pflicht`);
  }
  if (hasFastChargers) controllerReasons.push("bei Schnellladern Pflicht");
  if (RULES.controller.editions.includes(config.edition)) {
    controllerReasons.push("Voraussetzung für dynamisches Lastmanagement");
  }
  const controller = hasPoints && controllerReasons.length > 0;

  // Pflicht: Schnelllader nur mit Installation und Wartung Premium.
  const installation = hasPoints && (config.installation || hasFastChargers);
  const maintenance = hasFastChargers ? RULES.fastCharger.maintenance : config.maintenance;

  // Abhängigkeit und Ausschluss bei den Modulen.
  const publicLocked = !RULES.publicCharging.editions.includes(config.edition);
  const pvLocked = hasFastChargers;
  const modulePublic = config.modules.public && !publicLocked;
  const modulePv = config.modules.pv && !pvLocked;

  // Staffel, Laufzeit, Bundle.
  const wallboxRate = tierRate(RULES.wallboxTiers, wallboxes);
  const softwareRate = tierRate(RULES.softwareTiers, chargePoints);
  const termRate = RULES.terms[config.termMonths];
  const bundle =
    hasPoints &&
    RULES.bundle.editions.includes(config.edition) &&
    maintenance === RULES.bundle.maintenance &&
    installation;
  const bundleRate = bundle ? RULES.bundle.rate : 0;

  const softwareFactor = (1 - softwareRate) * (1 - termRate) * (1 - bundleRate);
  const maintenanceFactor = (1 - termRate) * (1 - bundleRate);

  const once = [];
  const monthly = [];
  const addLine = (key, quantity, factor = 1, note = null) => {
    if (quantity <= 0) return;
    const product = PRODUCTS[key];
    // Der Einzelpreis wird auf Cent gerundet, die Summe ist Einzelpreis mal
    // Menge. So stimmen die Line Items in HubSpot mit der Karte überein.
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
      discountRate: Math.round((1 - factor) * 10000) / 10000,
      total: round2(unitPrice * quantity),
      note,
    });
  };

  addLine("ac11", q.ac11, 1 - wallboxRate);
  addLine("ac22", q.ac22, 1 - wallboxRate);
  addLine("dc50", q.dc50);
  addLine("dc150", q.dc150);
  addLine("stand", q.stand);
  if (controller) addLine("controller", 1, 1, "automatisch ergänzt");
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

  const sum = (lines, field) =>
    round2(lines.reduce((total, line) => total + (field === "list" ? line.listPrice * line.quantity : line.total), 0));

  // Rabatt gilt nur für Einmalpreise.
  const onceGross = sum(once);
  const discountAmount = round2((onceGross * config.discountPercent) / 100);
  const onceNet = round2(onceGross - discountAmount);
  const monthlyTotal = sum(monthly);
  const contractValue = round2(onceNet + monthlyTotal * config.termMonths);
  const listOnce = sum(once, "list");
  const listMonthly = sum(monthly, "list");
  const listContractValue = round2(listOnce + listMonthly * config.termMonths);

  const needsApproval = config.discountPercent > RULES.discount.freeLimit;
  const reasonOk = config.discountReason.trim().length >= RULES.discount.minReasonLength;

  // Angewendete Regeln, je ein Satz, für „Warum dieser Preis?“.
  const appliedRules = [];
  const rule = (id, type, level, text) => appliedRules.push({ id, type, level, text });
  if (controller) {
    rule("controller_required", "Pflicht", "info",
      `Lastmanagement-Controller ergänzt: ${controllerReasons.join(", ")}.`);
  }
  if (hasFastChargers) {
    rule("fast_charger_service", "Pflicht", "info",
      "Schnelllader im Angebot: Installation und Wartung Premium sind fest gesetzt.");
  }
  if (pvLocked) {
    rule("pv_excluded", "Ausschluss", "muted",
      "Solar-Überschussladen ist mit Schnellladern nicht kombinierbar.");
  }
  if (hasPoints && publicLocked) {
    rule("public_needs_edition", "Abhängigkeit", "muted",
      "Öffentliches Laden setzt die Edition Betrieb oder Flotte voraus.");
  }
  if (wallboxRate) {
    rule("wallbox_tier", "Staffel", "ok",
      `${percentText(wallboxRate)} Mengenrabatt auf ${wallboxes} Wallboxen.`);
  }
  if (softwareRate) {
    rule("software_tier", "Staffel", "ok",
      `${percentText(softwareRate)} Mengenrabatt auf Software bei ${chargePoints} Ladepunkten.`);
  }
  if (hasPoints && termRate) {
    rule("term", "Laufzeit", "ok",
      `${percentText(termRate)} Nachlass auf laufende Preise bei ${config.termMonths} Monaten.`);
  }
  if (bundle) {
    rule("bundle", "Bundle", "ok",
      `Rundum-Paket aktiv: ${percentText(RULES.bundle.rate)} auf alle laufenden Preise.`);
  }
  if (config.discountPercent > 0) {
    const limit = RULES.discount.freeLimit;
    rule("discount", "Rabatt", needsApproval ? "warning" : "ok",
      needsApproval
        ? `${config.discountPercent} % auf Einmalpreise, über der Grenze von ${limit} %: Freigabe nötig.`
        : `${config.discountPercent} % auf Einmalpreise, innerhalb der Grenze von ${limit} %.`);
  }

  // Was das Erstellen des Angebots verhindert.
  const blockers = [];
  if (!hasPoints) blockers.push({ id: "no_charge_points", text: "Wähle mindestens einen Ladepunkt." });
  if (needsApproval && !reasonOk) {
    blockers.push({
      id: "reason_missing",
      text: `Begründung fehlt (mindestens ${RULES.discount.minReasonLength} Zeichen).`,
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
      standAvailable: wallboxes > 0,
    },
    controllerReasons,
    rates: { wallbox: wallboxRate, software: softwareRate, term: termRate, bundle: bundleRate },
    progress: {
      wallbox: nextTier(RULES.wallboxTiers, wallboxes),
      software: nextTier(RULES.softwareTiers, chargePoints),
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
      savings: round2(listContractValue - contractValue),
    },
    appliedRules,
    approval: { needed: needsApproval, reasonOk },
    blockers,
    canCreate: blockers.length === 0,
  };
}

// Empfehlung „Rundum-Paket“: Was kostet es, auf Installation und Wartung
// Premium zu wechseln, und was würde Premium ohne Paket-Nachlass kosten?
// Gibt null zurück, wenn das Paket schon aktiv oder nicht erreichbar ist.
export function bundleOffer(input) {
  const current = calculate(input);
  const { config, counts, effective, rates } = current;
  if (effective.bundle || counts.chargePoints === 0) return null;
  if (!RULES.bundle.editions.includes(config.edition)) return null;

  const withBundle = calculate({
    ...config,
    installation: true,
    maintenance: RULES.bundle.maintenance,
  });
  const currentMaintenance = MAINTENANCE[effective.maintenance];
  const premiumPrice = PRODUCTS[MAINTENANCE[RULES.bundle.maintenance]].price;
  const currentPrice = currentMaintenance ? PRODUCTS[currentMaintenance].price : 0;

  return {
    // Mehrpreis pro Monat mit Paket-Nachlass.
    monthlyDelta: round2(withBundle.totals.monthly - current.totals.monthly),
    // Mehrpreis pro Monat, wenn nur die Wartung wechselt, ohne Nachlass.
    monthlyDeltaWithoutBundle: round2(
      counts.chargePoints * (premiumPrice - currentPrice) * (1 - rates.term),
    ),
    // Einmaliger Mehrpreis, falls die Installation dazukommt.
    onceDelta: round2(withBundle.totals.onceNet - current.totals.onceNet),
    rate: RULES.bundle.rate,
  };
}
