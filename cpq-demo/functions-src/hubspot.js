// Kleiner Client für die HubSpot-API. Der Token kommt aus der Umgebung der
// Function und wird nie ausgegeben.

export class ApiError extends Error {
  constructor(status, message, path) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.path = path;
  }
}

export function createApi(token, fetchImpl = globalThis.fetch) {
  if (!token) throw new Error("Der Function fehlt der Zugangstoken der App.");
  if (!fetchImpl) throw new Error("Die Laufzeit der Function kennt kein fetch.");

  const request = async (method, path, body) => {
    const response = await fetchImpl(`https://api.hubapi.com${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return null;
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const message = data?.message ?? `HTTP ${response.status}`;
      throw new ApiError(response.status, message, path);
    }
    return data;
  };

  return {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    patch: (path, body) => request("PATCH", path, body),
  };
}
