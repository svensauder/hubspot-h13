import React from "react";
import { hubspot } from "@hubspot/ui-extensions";

import { Configurator } from "./cpq/Configurator.jsx";

hubspot.extend(() => <Configurator />);
