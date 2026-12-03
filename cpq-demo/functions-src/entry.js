// Gemeinsamer Rahmen der drei Functions: Deal-ID lesen, Fehler abfangen,
// Antwort in der Form { statusCode, body } zurückgeben. Der Statuscode ist
// immer 200: So kommt die Fehlermeldung sicher bis zur Karte. Ob es geklappt
// hat, steht in body.ok.

import { createApi } from "./hubspot.js";

const dealIdOf = (context) => {
  const id = context?.propertiesToSend?.hs_object_id;
  if (!id || !/^\d+$/.test(String(id))) throw new Error("Die Karte hat keine Deal-ID übergeben.");
  return String(id);
};

export const handler = (name, run) => async (context) => {
  try {
    const api = createApi(process.env.PRIVATE_APP_ACCESS_TOKEN);
    const body = await run({ api, context, dealId: () => dealIdOf(context) });
    return { statusCode: 200, body: { ok: true, ...body } };
  } catch (error) {
    // Nur Meldung und Pfad, nie Token oder Antwortdaten.
    console.error(`${name} fehlgeschlagen:`, error?.status ?? "", error?.path ?? "", error?.message);
    return { statusCode: 200, body: { ok: false, error: error?.message ?? "Unbekannter Fehler" } };
  }
};
