// Regeln des Beispielkatalogs als Daten. Die Auswertung steht in pricing.js.
// Wer eine Schwelle oder einen Satz ändert, ändert nur diese Datei.

export const RULES = {
  // Höchstmengen je Position in der Karte.
  maxQuantity: { ac11: 99, ac22: 99, dc50: 20, dc150: 20 },

  // Pflicht: Controller ab dieser Zahl Ladepunkte, bei Schnellladern oder
  // ab Edition Betrieb.
  controller: {
    minChargePoints: 5,
    editions: ["betrieb", "flotte"],
  },

  // Pflicht: Schnelllader nur mit Installation und dieser Wartung.
  fastCharger: { maintenance: "premium" },

  // Abhängigkeit: Öffentliches Laden nur mit diesen Editionen.
  publicCharging: { editions: ["betrieb", "flotte"] },

  // Staffeln, aufsteigend. "from" ist die Mindestmenge, "rate" der Nachlass.
  // Wallboxen: zählt nur Wallboxen, gilt nur für Wallboxen.
  wallboxTiers: [
    { from: 10, rate: 0.05 },
    { from: 25, rate: 0.1 },
  ],
  // Software: zählt alle Ladepunkte, gilt für Edition und Module.
  softwareTiers: [
    { from: 20, rate: 0.1 },
    { from: 50, rate: 0.2 },
  ],

  // Laufzeit in Monaten und Nachlass auf Software und Wartung.
  terms: { 12: 0, 36: 0.08, 60: 0.15 },

  // Bundle: Edition ab Betrieb, Installation und Wartung Premium.
  bundle: {
    editions: ["betrieb", "flotte"],
    maintenance: "premium",
    rate: 0.05,
  },

  // Rabatt in Prozent auf Einmalpreise.
  discount: { freeLimit: 10, max: 30, minReasonLength: 10 },
};
