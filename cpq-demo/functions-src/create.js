import { handler } from "./entry.js";
import { createQuote } from "./service.js";

export const main = handler("cpq_create", ({ api, context, dealId }) =>
  createQuote(api, dealId(), context?.parameters?.config ?? {}),
);
