// Verbindung der Karte zu den drei Functions der App. Die Deal-ID kommt nie
// aus der Karte selbst: HubSpot hängt sie über propertiesToSend an.

const FAILED = "Die Function hat nicht geantwortet.";

export function createBackend(serverless) {
  const call = async (name, parameters = {}) => {
    const result = await serverless(name, { parameters, propertiesToSend: ["hs_object_id"] });
    const body = result?.body ?? result;
    if (!body || typeof body !== "object") throw new Error(FAILED);
    if (body.ok === false) throw new Error(body.error || FAILED);
    return body;
  };
  return {
    load: () => call("cpq_load"),
    setup: () => call("cpq_setup"),
    create: (config) => call("cpq_create", { config }),
    approve: () => call("cpq_approve"),
  };
}
