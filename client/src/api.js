// Relative base: in production the API is served from the same origin
// as the frontend, so no host is hard-coded. VITE_API_URL still
// overrides this when set, for example in local development.
const API_URL = import.meta.env.VITE_API_URL || "/api";

export function getToken() {
  return localStorage.getItem("arcsale_token");
}

export function saveSession(token, user) {
  localStorage.setItem("arcsale_token", token);
  localStorage.setItem("arcsale_user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("arcsale_token");
  localStorage.removeItem("arcsale_user");
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("arcsale_user") || "null");
  } catch (error) {
    return null;
  }
}

export async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Keep the HTTP status on the error so pages can tell an expired
    // login or a wrong role (401, 403) apart from a plain failure and
    // redirect instead of showing a half empty page.
    const err = new Error(body.message || "Request failed");
    err.status = res.status;
    throw err;
  }
  return body;
}
