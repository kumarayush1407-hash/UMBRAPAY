export async function api(path, options = {}) {
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
 const response = await fetch(`${API_BASE_URL}/api/${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof payload?.detail === "string"
        ? payload.detail
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload;
}
