import React from "react";
import { hubspot } from "@hubspot/ui-extensions";
import { Configurator } from "./cpq/Configurator.jsx";
import { createBackend } from "./cpq/backend.js";

const backend = createBackend(hubspot.serverless);

hubspot.extend(({ actions }) => (
  <Configurator backend={backend} onChanged={actions?.refreshObjectProperties} />
));
