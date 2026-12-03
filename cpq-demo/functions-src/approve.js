import { handler } from "./entry.js";
import { approveQuote } from "./service.js";

export const main = handler("cpq_approve", ({ api, dealId }) => approveQuote(api, dealId()));
