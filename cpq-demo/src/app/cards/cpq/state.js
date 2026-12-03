// Zustand der Karte als reine Funktion. Die Oberfläche löst nur Aktionen aus.

import { calculate, defaultConfig, normalizeConfig } from "./pricing.js";

export const STEPS = ["Hardware", "Software", "Service", "Konditionen"];
const LAST_STEP = STEPS.length - 1;

export const initialState = () => ({
  config: defaultConfig(),
  step: 0,
  // null, solange kein Angebot erstellt ist. In Phase 2 nur Vorschau.
  created: null,
});

const withConfig = (state, patch) => ({
  ...state,
  config: normalizeConfig({ ...state.config, ...patch }),
});

export function reducer(state, action) {
  const { config } = state;
  switch (action.type) {
    case "reset":
      return initialState();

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

    case "create": {
      const result = calculate(config);
      if (!result.canCreate || state.step !== LAST_STEP) return state;
      return {
        ...state,
        created: {
          title: "Angebot Ladeinfrastruktur, Version 1",
          status: result.approval.needed ? "waiting" : "ready",
          task: result.approval.needed,
          approved: false,
        },
      };
    }
    case "approve":
      if (!state.created || state.created.status !== "waiting") return state;
      return { ...state, created: { ...state.created, status: "ready", approved: true } };
    case "edit":
      return { ...state, created: null, step: LAST_STEP };

    default:
      return state;
  }
}
