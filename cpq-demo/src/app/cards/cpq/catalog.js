// Beispielkatalog Ladeinfrastruktur. Alle Produkte und Preise sind erfunden.
// Preise netto in Euro. "once" = einmalig je Stück,
// "monthly" = je Ladepunkt und Monat.

export const PRODUCTS = {
  ac11: {
    sku: "CPQ-HW-AC11",
    name: "Wallbox AC 11 kW",
    description: "Ein Ladepunkt, Wandmontage",
    group: "hardware",
    billing: "once",
    price: 890,
  },
  ac22: {
    sku: "CPQ-HW-AC22",
    name: "Wallbox AC 22 kW",
    description: "Ein Ladepunkt, Wandmontage, schnelleres Laden",
    group: "hardware",
    billing: "once",
    price: 1190,
  },
  dc50: {
    sku: "CPQ-HW-DC50",
    name: "Schnelllader DC 50 kW",
    description: "Ein Ladepunkt, Standgerät",
    group: "hardware",
    billing: "once",
    price: 24900,
  },
  dc150: {
    sku: "CPQ-HW-DC150",
    name: "Schnelllader DC 150 kW",
    description: "Ein Ladepunkt, Standgerät, für Durchgangsverkehr",
    group: "hardware",
    billing: "once",
    price: 58000,
  },
  stand: {
    sku: "CPQ-HW-STAND",
    name: "Standfuß für Wallbox",
    description: "Für Stellplätze ohne Wand, höchstens einer pro Wallbox",
    group: "hardware",
    billing: "once",
    price: 240,
  },
  controller: {
    sku: "CPQ-HW-CTRL",
    name: "Lastmanagement-Controller",
    description: "Verteilt die Anschlussleistung auf alle Ladepunkte",
    group: "hardware",
    billing: "once",
    price: 1450,
  },
  installAc: {
    sku: "CPQ-SV-INST-AC",
    name: "Installation Wallbox",
    description: "Montage, Anschluss und Abnahme je Wallbox",
    group: "service",
    billing: "once",
    price: 380,
  },
  installDc: {
    sku: "CPQ-SV-INST-DC",
    name: "Installation Schnelllader",
    description: "Montage, Anschluss und Abnahme je Schnelllader",
    group: "service",
    billing: "once",
    price: 2900,
  },
  training: {
    sku: "CPQ-SV-TRAIN",
    name: "Betreiber-Schulung",
    description: "Ein halber Tag vor Ort für das Team des Betreibers",
    group: "service",
    billing: "once",
    price: 690,
  },
  editionBasis: {
    sku: "CPQ-SW-BASIS",
    name: "Software Basis",
    description: "Überwachung und Störungsmeldung",
    group: "software",
    billing: "monthly",
    price: 4,
  },
  editionBetrieb: {
    sku: "CPQ-SW-BETRIEB",
    name: "Software Betrieb",
    description: "Basis plus dynamisches Lastmanagement",
    group: "software",
    billing: "monthly",
    price: 9,
  },
  editionFlotte: {
    sku: "CPQ-SW-FLOTTE",
    name: "Software Flotte",
    description: "Betrieb plus Fahrer-Abrechnung und Flottenberichte",
    group: "software",
    billing: "monthly",
    price: 14,
  },
  modulePublic: {
    sku: "CPQ-SW-PUBLIC",
    name: "Öffentliches Laden",
    description: "Abrechnung mit Fremdkunden per Ladekarte und App",
    group: "software",
    billing: "monthly",
    price: 6,
  },
  modulePv: {
    sku: "CPQ-SW-PV",
    name: "Solar-Überschussladen",
    description: "Lädt bevorzugt mit eigenem Solarstrom",
    group: "software",
    billing: "monthly",
    price: 3,
  },
  maintenanceBasis: {
    sku: "CPQ-SV-MAINT-BASIS",
    name: "Wartung Basis",
    description: "Fernwartung an Werktagen",
    group: "service",
    billing: "monthly",
    price: 5,
  },
  maintenancePremium: {
    sku: "CPQ-SV-MAINT-PREMIUM",
    name: "Wartung Premium",
    description: "Fernwartung und Techniker vor Ort binnen 24 Stunden",
    group: "service",
    billing: "monthly",
    price: 12,
  },
};

// Auswahlwerte der Konfiguration und das Produkt dahinter.
export const EDITIONS = {
  basis: "editionBasis",
  betrieb: "editionBetrieb",
  flotte: "editionFlotte",
};

export const MODULES = {
  public: "modulePublic",
  pv: "modulePv",
};

// "none" steht für "Keine Wartung" und hat kein Produkt.
export const MAINTENANCE = {
  none: null,
  basis: "maintenanceBasis",
  premium: "maintenancePremium",
};

export const GROUP_LABELS = {
  hardware: "Hardware",
  software: "Software",
  service: "Service",
};
