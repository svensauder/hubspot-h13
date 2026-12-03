import { handler } from "./entry.js";
import { runSetup } from "./service.js";

export const main = handler("cpq_setup", ({ api }) => runSetup(api));
