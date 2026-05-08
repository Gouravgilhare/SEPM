const DEFAULT_BASE = "http://localhost:5000/api";

export const API_BASE = import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE;

async function jsonFetch(path, options) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {})
    },
    ...options
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body?.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  health: () => jsonFetch("/health"),

  listUsers: () => jsonFetch("/users"),
  upsertUser: (user) => jsonFetch("/users", { method: "POST", body: JSON.stringify(user) }),

  getFaces: () => jsonFetch("/faces"),
  enrollFace: ({ email, descriptor }) =>
    jsonFetch("/faces/enroll", { method: "POST", body: JSON.stringify({ email, descriptor }) }),
  clearFaces: () => jsonFetch("/faces", { method: "DELETE" }),

  listLogs: (limit = 50) => jsonFetch(`/logs?limit=${encodeURIComponent(limit)}`),
  createLog: ({ activity, confidence, faceName, faceConfidence }) =>
    jsonFetch("/logs", {
      method: "POST",
      body: JSON.stringify({ activity, confidence, faceName, faceConfidence })
    }),
  clearLogs: () => jsonFetch("/logs", { method: "DELETE" })
};
