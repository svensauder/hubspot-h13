// Zustand der Karte als reine Funktion. Die Oberfläche löst nur Aktionen aus.

import { calculate, defaultConfig, normalizeConfig } from "./pricing.js";

export const STEPS = ["Hardware", "Software", "Service", "Konditionen"];
const LAST_STEP = STEPS.length - 1;

export const initialState = () => ({
  config: defaultConfig(),
  step: 0,
  // null, solange kein Angebot erstellt ist. Sonst die Antwort der Function
  // cpq_create, ohne Verbindung zu HubSpot eine Vorschau (preview: true).
  created: null,
  // Verbindung zu HubSpot: Stand der Einrichtung, laufender Aufruf, Fehler.
  setup: null,
  loading: false,
  busy: null,
  error: null,
});

// Ergebnis ohne Verbindung zu HubSpot: zeigt, was beim Erstellen entstünde.
export const previewCreated = (result) => ({
  preview: true,
  version: 1,
  title: "Ladeinfrastruktur, Version 1",
  status: result.approval.needed ? "waiting" : "ready",
  quoteId: null,
  quoteLink: null,
  lineItems: result.lines.once.length + result.lines.monthly.length,
  amount: result.totals.contractValue,
  termMonths: result.config.termMonths,
  discountPercent: result.config.discountPercent,
  taskId: null,
  taskSubject: result.approval.needed ? `Rabatt ${result.config.discountPercent} % freigeben` : null,
  approved: false,
  warnings: [],
});

const savedConfig = (input) => {
  try {
    return input ? normalizeConfig(input) : null;
  } catch {
    return null; // Gespeichertes passt nicht mehr zum Katalog.
  }
};

const withConfig = (state, patch) => ({
  ...state,
  config: normalizeConfig({ ...state.config, ...patch }),
});

export function reducer(state, action) {
  const { config } = state;
  switch (action.type) {
    case "reset":
      return { ...initialState(), setup: state.setup };

    case "loading":
      return { ...state, loading: true, error: null };
    case "loaded": {
      const saved = savedConfig(action.config);
      const created = saved && action.created ? action.created : null;
      return {
        ...state,
        loading: false,
        setup: action.setup ?? null,
        config: saved ?? state.config,
        created,
        step: created ? LAST_STEP : state.step,
      };
    }
    case "busy":
      return { ...state, busy: action.what, error: null };
    case "failed":
      return { ...state, loading: false, busy: null, error: String(action.error || "Unbekannter Fehler") };
    case "setupDone":
      return { ...state, busy: null, setup: action.setup ?? state.setup };

    case "setQuantity":
      return withConfig(state, {
        quantities: { ...config.quantities, [action.key]: action.value },
      });
    case "setEdition":
      return withConfig(state, { edition: action.value });
    case "setModule":
      return withConfig(state, {
        modules: { ...config.modules, [action.key]: action.checked },
      });
    case "setInstallation":
      return withConfig(state, { installation: action.checked });
    case "setTraining":
      return withConfig(state, { training: action.checked });
    case "setMaintenance":
      return withConfig(state, { maintenance: action.value });
    case "setTerm":
      return withConfig(state, { termMonths: Number(action.value) });
    case "setDiscount":
      return withConfig(state, { discountPercent: action.value });
    case "setReason":
      return withConfig(state, { discountReason: action.value });

    // Lösungen mit einem Klick.
    case "fixEdition":
      return withConfig(state, { edition: "betrieb" });
    case "takeBundle":
      return withConfig(state, { installation: true, maintenance: "premium" });

    case "goto": {
      const hasPoints = calculate(config).counts.chargePoints > 0;
      const step = Math.max(0, Math.min(LAST_STEP, Number(action.step)));
      if (!hasPoints && step !== 0) return state;
      return { ...state, step, created: null };
    }
    case "next": {
      if (calculate(config).counts.chargePoints === 0) return state;
      return { ...state, step: Math.min(LAST_STEP, state.step + 1) };
    }
    case "back":
      return { ...state, step: Math.max(0, state.step - 1) };

    case "created": {
      if (!action.created || state.step !== LAST_STEP) return { ...state, busy: null };
      return { ...state, busy: null, error: null, created: action.created };
    }
    case "edit":
      return { ...state, created: null, step: LAST_STEP };

    default:
      return state;
  }
}
