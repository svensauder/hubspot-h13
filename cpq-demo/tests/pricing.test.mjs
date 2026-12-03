// Tests der Preisrechnung. Jeder Block gehört zu einer Zeile der Regeltabelle
// in docs/PLAN-CPQ-KARTE.md. Erwartete Beträge sind von Hand gerechnet.
// Start: npm test (im Verzeichnis cpq-demo)

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { calculate, defaultConfig, normalizeConfig } from "../src/app/cards/cpq/pricing.js";
import { PRODUCTS, EDITIONS, MODULES, MAINTENANCE } from "../src/app/cards/cpq/catalog.js";
import { RULES } from "../src/app/cards/cpq/rules.js";

// Kleinste Konfiguration ohne jede Regel: Basis, 12 Monate, nichts dazu.
const plain = (overrides = {}) => ({
  quantities: { ac11: 1, ac22: 0, dc50: 0, dc150: 0, stand: 0 },
  edition: "basis",
  modules: { public: false, pv: false },
  installation: false,
  maintenance: "none",
  training: false,
  termMonths: 12,
  discountPercent: 0,
  discountReason: "",
  ...overrides,
});
const qty = (q) => ({ ac11: 0, ac22: 0, dc50: 0, dc150: 0, stand: 0, ...q });
const line = (result, key) =>
  [...result.lines.once, ...result.lines.monthly].find((l) => l.key === key);
const ruleIds = (result) => result.appliedRules.map((r) => r.id);

describe("Katalog", () => {
  it("jedes Produkt hat SKU, Namen, Beschreibung, Gruppe, Abrechnung und Preis", () => {
    const skus = new Set();
    for (const [key, p] of Object.entries(PRODUCTS)) {
      assert.match(p.sku, /^CPQ-(HW|SW|SV)-[A-Z0-9-]+$/, key);
      assert.ok(p.name && p.description, key);
      assert.ok(["hardware", "software", "service"].includes(p.group), key);
      assert.ok(["once", "monthly"].includes(p.billing), key);
      assert.ok(p.price > 0, key);
      skus.add(p.sku);
    }
    assert.equal(skus.size, Object.keys(PRODUCTS).length, "SKU doppelt vergeben");
  });

  it("Auswahlwerte zeigen auf vorhandene Produkte", () => {
    const keys = [...Object.values(EDITIONS), ...Object.values(MODULES), ...Object.values(MAINTENANCE)];
    for (const key of keys.filter(Boolean)) assert.ok(PRODUCTS[key], key);
  });

  it("Hardware ist einmalig, Software läuft monatlich", () => {
    for (const p of Object.values(PRODUCTS)) {
      if (p.group === "hardware") assert.equal(p.billing, "once", p.sku);
      if (p.group === "software") assert.equal(p.billing, "monthly", p.sku);
    }
  });
});

describe("Ausgangszustand", () => {
  it("öffnet gefüllt mit von Hand gerechneten Summen", () => {
    const r = calculate(defaultConfig());
    // Einmalig: 8 × 890 + Controller 1.450 + 8 × 380 Installation
    assert.equal(r.totals.onceNet, 11610);
    // Monatlich: 8 × (9 × 0,92) + 8 × (5 × 0,92) = 66,24 + 36,80
    assert.equal(line(r, "editionBetrieb").unitPrice, 8.28);
    assert.equal(line(r, "maintenanceBasis").unitPrice, 4.6);
    assert.equal(r.totals.monthly, 103.04);
    // Vertragswert: 11.610 + 103,04 × 36
    assert.equal(r.totals.contractValue, 15319.44);
    // Liste: 11.610 + (72 + 40) × 36 = 15.642
    assert.equal(r.totals.listContractValue, 15642);
    assert.equal(r.totals.savings, 322.56);
    assert.equal(r.canCreate, true);
  });

  it("ohne Regel gilt der Listenpreis und die Regelliste ist bis auf die Modulsperre leer", () => {
    const r = calculate(plain());
    assert.equal(r.totals.onceNet, 890);
    assert.equal(r.totals.monthly, 4);
    assert.equal(r.totals.contractValue, 890 + 4 * 12);
    assert.equal(r.totals.savings, 0);
    assert.deepEqual(ruleIds(r), ["public_needs_edition"]);
  });

  it("jede Position ist Einzelpreis mal Menge, die Summen sind die Summe der Positionen", () => {
    const r = calculate(plain({
      quantities: qty({ ac11: 17, ac22: 9, dc50: 2, stand: 3 }),
      edition: "flotte", modules: { public: true, pv: true }, training: true,
      termMonths: 60, discountPercent: 7,
    }));
    for (const l of [...r.lines.once, ...r.lines.monthly]) {
      assert.equal(l.total, Math.round(l.unitPrice * l.quantity * 100) / 100, l.key);
    }
    const sum = (ls) => Math.round(ls.reduce((t, l) => t + l.total, 0) * 100) / 100;
    assert.equal(r.totals.onceGross, sum(r.lines.once));
    assert.equal(r.totals.monthly, sum(r.lines.monthly));
  });
});

describe("Pflicht: Controller ab 5 Ladepunkten, bei Schnellladern oder ab Edition Betrieb", () => {
  it("4 Ladepunkte mit Basis: kein Controller", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 4 }) }));
    assert.equal(r.effective.controller, false);
    assert.equal(line(r, "controller"), undefined);
  });

  it("5 Ladepunkte mit Basis: Controller", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 3, ac22: 2 }) }));
    assert.equal(r.effective.controller, true);
    assert.deepEqual(r.controllerReasons, ["ab 5 Ladepunkten Pflicht"]);
  });

  it("ein Schnelllader genügt", () => {
    const r = calculate(plain({ quantities: qty({ dc50: 1 }) }));
    assert.equal(r.effective.controller, true);
    assert.ok(r.controllerReasons.includes("bei Schnellladern Pflicht"));
  });

  it("Edition Betrieb und Flotte genügen, auch bei einem Ladepunkt", () => {
    for (const edition of ["betrieb", "flotte"]) {
      const r = calculate(plain({ edition }));
      assert.equal(r.effective.controller, true, edition);
    }
  });

  it("genau ein Controller zum Listenpreis, gekennzeichnet, auch wenn alle Gründe zutreffen", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 30, dc150: 2 }), edition: "flotte" }));
    const c = line(r, "controller");
    assert.equal(c.quantity, 1);
    assert.equal(c.total, 1450);
    assert.equal(c.note, "automatisch ergänzt");
    assert.equal(r.controllerReasons.length, 3);
    assert.ok(ruleIds(r).includes("controller_required"));
  });

  it("ohne Ladepunkt kein Controller", () => {
    const r = calculate(plain({ quantities: qty({}), edition: "flotte" }));
    assert.equal(r.effective.controller, false);
    assert.equal(r.lines.once.length + r.lines.monthly.length, 0);
  });
});

describe("Pflicht: Schnelllader nur mit Installation und Wartung Premium", () => {
  it("setzt beides fest, auch wenn abgewählt", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 2, dc50: 1 }) }));
    assert.equal(r.effective.installation, true);
    assert.equal(r.effective.maintenance, "premium");
    assert.equal(r.locks.installationForced, true);
    assert.equal(r.locks.maintenanceForced, true);
    assert.equal(line(r, "installAc").quantity, 2);
    assert.equal(line(r, "installDc").total, 2900);
    assert.equal(line(r, "maintenancePremium").quantity, 3);
    assert.equal(line(r, "maintenanceBasis"), undefined);
    assert.ok(ruleIds(r).includes("fast_charger_service"));
  });

  it("die Auswahl bleibt erhalten und gilt wieder, sobald der Schnelllader entfällt", () => {
    const withDc = calculate(plain({ quantities: qty({ ac11: 2, dc50: 1 }), maintenance: "basis" }));
    assert.equal(withDc.config.maintenance, "basis");
    const without = calculate({ ...withDc.config, quantities: qty({ ac11: 2 }) });
    assert.equal(without.effective.maintenance, "basis");
    assert.equal(without.effective.installation, false);
  });

  it("ohne Schnelllader bleiben Installation und Wartung frei wählbar", () => {
    const r = calculate(plain({ quantities: qty({ ac22: 3 }) }));
    assert.equal(r.locks.installationForced, false);
    assert.equal(line(r, "installAc"), undefined);
    assert.equal(r.effective.maintenance, "none");
    assert.equal(r.lines.monthly.length, 1);
  });
});

describe("Abhängigkeit: Öffentliches Laden nur ab Edition Betrieb", () => {
  it("mit Basis gesperrt und nicht berechnet, mit Begründung", () => {
    const r = calculate(plain({ modules: { public: true, pv: false } }));
    assert.equal(r.locks.modulePublic, true);
    assert.equal(r.effective.modulePublic, false);
    assert.equal(line(r, "modulePublic"), undefined);
    assert.ok(ruleIds(r).includes("public_needs_edition"));
  });

  it("mit Betrieb und Flotte wählbar und je Ladepunkt berechnet", () => {
    for (const edition of ["betrieb", "flotte"]) {
      const r = calculate(plain({ quantities: qty({ ac11: 3 }), edition, modules: { public: true, pv: false } }));
      assert.equal(r.locks.modulePublic, false, edition);
      assert.equal(line(r, "modulePublic").quantity, 3, edition);
      assert.equal(line(r, "modulePublic").total, 18, edition);
    }
  });
});

describe("Abhängigkeit: Standfuß höchstens einer pro Wallbox", () => {
  it("begrenzt die Menge auf die Zahl der Wallboxen", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 2, ac22: 1, stand: 9 }) }));
    assert.equal(r.config.quantities.stand, 3);
    assert.equal(line(r, "stand").total, 3 * 240);
  });

  it("Schnelllader zählen nicht, ohne Wallbox ist der Standfuß gesperrt", () => {
    const r = calculate(plain({ quantities: qty({ dc50: 2, stand: 2 }) }));
    assert.equal(r.config.quantities.stand, 0);
    assert.equal(r.locks.standAvailable, false);
    assert.equal(line(r, "stand"), undefined);
  });
});

describe("Ausschluss: Solar-Überschussladen nicht mit Schnellladern", () => {
  it("ohne Schnelllader wählbar, auch mit Basis", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 2 }), modules: { public: false, pv: true } }));
    assert.equal(r.locks.modulePv, false);
    assert.equal(line(r, "modulePv").total, 6);
  });

  it("mit Schnelllader gesperrt und nicht berechnet", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 2, dc150: 1 }), modules: { public: false, pv: true } }));
    assert.equal(r.locks.modulePv, true);
    assert.equal(r.effective.modulePv, false);
    assert.equal(line(r, "modulePv"), undefined);
    assert.ok(ruleIds(r).includes("pv_excluded"));
  });
});

describe("Staffel: Wallboxen ab 10 Stück 5 %, ab 25 Stück 10 %", () => {
  const unit = (n) => line(calculate(plain({ quantities: qty({ ac11: n }) })), "ac11").unitPrice;

  it("Grenzen 9, 10, 24, 25", () => {
    assert.equal(unit(9), 890);
    assert.equal(unit(10), 845.5);
    assert.equal(unit(24), 845.5);
    assert.equal(unit(25), 801);
  });

  it("beide Wallbox-Typen zählen zusammen und bekommen beide den Satz", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 6, ac22: 4 }) }));
    assert.equal(r.rates.wallbox, 0.05);
    assert.equal(line(r, "ac11").unitPrice, 845.5);
    assert.equal(line(r, "ac22").unitPrice, 1130.5);
    assert.ok(ruleIds(r).includes("wallbox_tier"));
  });

  it("Schnelllader zählen nicht mit und werden nicht rabattiert, ebenso Zubehör und Installation", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 9, dc50: 5, stand: 2 }) }));
    assert.equal(r.rates.wallbox, 0);
    const big = calculate(plain({ quantities: qty({ ac11: 25, dc50: 1, stand: 2 }) }));
    assert.equal(line(big, "dc50").unitPrice, 24900);
    assert.equal(line(big, "stand").unitPrice, 240);
    assert.equal(line(big, "controller").unitPrice, 1450);
    assert.equal(line(big, "installAc").unitPrice, 380);
  });

  it("meldet den Abstand zur nächsten Stufe für den Fortschrittsbalken", () => {
    assert.deepEqual(calculate(plain({ quantities: qty({ ac11: 8 }) })).progress.wallbox,
      { from: 10, rate: 0.05, missing: 2 });
    assert.equal(calculate(plain({ quantities: qty({ ac11: 12 }) })).progress.wallbox.missing, 13);
    assert.equal(calculate(plain({ quantities: qty({ ac11: 25 }) })).progress.wallbox, null);
  });
});

describe("Staffel: Software ab 20 Ladepunkten 10 %, ab 50 20 %", () => {
  const unit = (n) => line(calculate(plain({ quantities: qty({ ac11: n }) })), "editionBasis").unitPrice;

  it("Grenzen 19, 20, 49, 50", () => {
    assert.equal(unit(19), 4);
    assert.equal(unit(20), 3.6);
    assert.equal(unit(49), 3.6);
    assert.equal(unit(50), 3.2);
  });

  it("alle Ladepunkte zählen, auch Schnelllader", () => {
    const r = calculate(plain({ quantities: qty({ ac11: 15, dc50: 5 }) }));
    assert.equal(r.counts.chargePoints, 20);
    assert.equal(r.rates.software, 0.1);
  });

  it("gilt für Edition und Module, nicht für die Wartung", () => {
    const r = calculate(plain({
      quantities: qty({ ac11: 20 }), edition: "betrieb",
      modules: { public: true, pv: true }, maintenance: "basis",
    }));
    assert.equal(line(r, "editionBetrieb").unitPrice, 8.1);
    assert.equal(line(r, "modulePublic").unitPrice, 5.4);
    assert.equal(line(r, "modulePv").unitPrice, 2.7);
    assert.equal(line(r, "maintenanceBasis").unitPrice, 5);
    assert.ok(ruleIds(r).includes("software_tier"));
  });
});

describe("Laufzeit: 36 Monate 8 %, 60 Monate 15 % auf Software und Wartung", () => {
  const run = (termMonths) => calculate(plain({
    quantities: qty({ ac11: 2 }), modules: { public: false, pv: true },
    maintenance: "basis", installation: true, termMonths,
  }));

  it("12 Monate: Listenpreis, keine Regel", () => {
    const r = run(12);
    assert.equal(line(r, "editionBasis").unitPrice, 4);
    assert.ok(!ruleIds(r).includes("term"));
  });

  it("36 Monate: 8 % auf Edition, Modul und Wartung", () => {
    const r = run(36);
    assert.equal(line(r, "editionBasis").unitPrice, 3.68);
    assert.equal(line(r, "modulePv").unitPrice, 2.76);
    assert.equal(line(r, "maintenanceBasis").unitPrice, 4.6);
  });

  it("60 Monate: 15 %", () => {
    const r = run(60);
    assert.equal(line(r, "editionBasis").unitPrice, 3.4);
    assert.equal(line(r, "maintenanceBasis").unitPrice, 4.25);
    assert.ok(ruleIds(r).includes("term"));
  });

  it("Einmalpreise bleiben unberührt, der Vertragswert rechnet mit der Laufzeit", () => {
    const a = run(12), b = run(60);
    assert.equal(a.totals.onceNet, b.totals.onceNet);
    assert.equal(b.totals.contractValue, b.totals.onceNet + b.totals.monthly * 60);
  });

  it("eine unbekannte Laufzeit ist ein Fehler", () => {
    assert.throws(() => calculate(plain({ termMonths: 24 })), RangeError);
  });
});

describe("Bundle: Edition ab Betrieb, Installation und Wartung Premium: 5 % auf laufende Preise", () => {
  const full = (overrides = {}) => plain({
    quantities: qty({ ac11: 2 }), edition: "betrieb",
    installation: true, maintenance: "premium", ...overrides,
  });

  it("aktiv, wenn alle drei Bedingungen erfüllt sind", () => {
    const r = calculate(full({ modules: { public: true, pv: false } }));
    assert.equal(r.effective.bundle, true);
    assert.equal(line(r, "editionBetrieb").unitPrice, 8.55);
    assert.equal(line(r, "modulePublic").unitPrice, 5.7);
    assert.equal(line(r, "maintenancePremium").unitPrice, 11.4);
    assert.ok(ruleIds(r).includes("bundle"));
  });

  it("fehlt eine Bedingung, gibt es kein Bundle", () => {
    for (const miss of [{ edition: "basis" }, { installation: false }, { maintenance: "basis" }]) {
      const r = calculate(full(miss));
      assert.equal(r.effective.bundle, false, JSON.stringify(miss));
      assert.equal(r.rates.bundle, 0);
    }
  });

  it("Einmalpreise bleiben unberührt", () => {
    const r = calculate(full());
    assert.equal(line(r, "ac11").unitPrice, 890);
    assert.equal(line(r, "installAc").unitPrice, 380);
  });

  it("greift auch, wenn Schnelllader Installation und Premium erzwingen", () => {
    const r = calculate(full({ quantities: qty({ dc50: 1 }), installation: false, maintenance: "none" }));
    assert.equal(r.effective.bundle, true);
  });

  it("Staffel, Laufzeit und Bundle multiplizieren sich", () => {
    const r = calculate(full({ quantities: qty({ ac11: 20 }), termMonths: 60 }));
    // 9 × 0,90 × 0,85 × 0,95 = 6,54075
    assert.equal(line(r, "editionBetrieb").unitPrice, 6.54);
    // 12 × 0,85 × 0,95 = 9,69
    assert.equal(line(r, "maintenancePremium").unitPrice, 9.69);
  });
});

describe("Rabatt: bis 10 % frei, darüber Begründung und Freigabe, höchstens 30 %", () => {
  const base = (discountPercent, discountReason = "") => plain({
    quantities: qty({ ac11: 10 }), installation: true, maintenance: "basis",
    discountPercent, discountReason,
  });

  it("gilt nur für Einmalpreise", () => {
    const without = calculate(base(0)), with10 = calculate(base(10));
    // Einmalig brutto: 10 × 845,50 + 1.450 + 10 × 380 = 13.705
    assert.equal(with10.totals.onceGross, 13705);
    assert.equal(with10.totals.discountAmount, 1370.5);
    assert.equal(with10.totals.onceNet, 12334.5);
    assert.equal(with10.totals.monthly, without.totals.monthly);
  });

  it("10 % sind frei, ohne Begründung", () => {
    const r = calculate(base(10));
    assert.equal(r.approval.needed, false);
    assert.equal(r.canCreate, true);
    assert.equal(r.appliedRules.find((x) => x.id === "discount").level, "ok");
  });

  it("11 % brauchen Freigabe und eine Begründung", () => {
    const r = calculate(base(11));
    assert.equal(r.approval.needed, true);
    assert.equal(r.canCreate, false);
    assert.deepEqual(r.blockers.map((b) => b.id), ["reason_missing"]);
    assert.equal(r.appliedRules.find((x) => x.id === "discount").level, "warning");
  });

  it("die Begründung braucht mindestens 10 Zeichen, Leerzeichen zählen nicht", () => {
    assert.equal(calculate(base(15, "zu kurz  ")).canCreate, false);
    assert.equal(calculate(base(15, "          ")).canCreate, false);
    const ok = calculate(base(15, "Wettbewerbsangebot liegt vor"));
    assert.equal(ok.canCreate, true);
    assert.equal(ok.approval.needed, true);
  });

  it("mehr als 30 % gibt es nicht, weniger als 0 % auch nicht", () => {
    assert.equal(calculate(base(45, "Wettbewerbsangebot liegt vor")).config.discountPercent, 30);
    assert.equal(calculate(base(30, "Wettbewerbsangebot liegt vor")).totals.discountAmount, 4111.5);
    assert.equal(calculate(base(-5)).config.discountPercent, 0);
  });
});

describe("Eingaben", () => {
  it("ohne Ladepunkt lässt sich kein Angebot erstellen", () => {
    const r = calculate(plain({ quantities: qty({}) }));
    assert.equal(r.canCreate, false);
    assert.deepEqual(r.blockers.map((b) => b.id), ["no_charge_points"]);
    assert.equal(r.totals.contractValue, 0);
  });

  it("Mengen werden auf ganze Zahlen im erlaubten Bereich gebracht", () => {
    const c = normalizeConfig({ quantities: { ac11: 500, ac22: -3, dc50: 21, dc150: "4.9", stand: "x" } });
    assert.deepEqual(c.quantities, {
      ac11: RULES.maxQuantity.ac11, ac22: 0, dc50: RULES.maxQuantity.dc50, dc150: 4, stand: 0,
    });
  });

  it("unbekannte Edition oder Wartung ist ein Fehler", () => {
    assert.throws(() => calculate(plain({ edition: "gold" })), RangeError);
    assert.throws(() => calculate(plain({ maintenance: "toString" })), RangeError);
  });

  it("fehlende Angaben fallen auf den Ausgangszustand zurück", () => {
    assert.deepEqual(normalizeConfig({ quantities: defaultConfig().quantities }), defaultConfig());
  });

  it("die Rechnung ist rein: gleiche Eingabe, gleiche Ausgabe, Eingabe unverändert", () => {
    const input = plain({ quantities: qty({ ac11: 12, stand: 99 }), discountPercent: 99 });
    const copy = structuredClone(input);
    assert.deepEqual(calculate(input), calculate(input));
    assert.deepEqual(input, copy);
  });

  it("die gespeicherte Konfiguration übersteht JSON und ergibt denselben Preis", () => {
    const first = calculate(plain({ quantities: qty({ ac11: 26, dc50: 1 }), edition: "flotte", termMonths: 60, discountPercent: 12, discountReason: "Rahmenvertrag in Aussicht" }));
    const again = calculate(JSON.parse(JSON.stringify(first.config)));
    assert.deepEqual(again.totals, first.totals);
  });
});
