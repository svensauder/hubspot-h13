import { handler } from "./entry.js";
import { loadState } from "./service.js";

export const main = handler("cpq_load", ({ api, dealId }) => loadState(api, dealId()));
