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
  shopTenantId = null;
}

// The shop the point of sale is open for. The super admin has no shop
// of their own, so when a shop link is open the shop id is attached to
// every shop request, telling the server which shop the super admin is
// working inside. Owners and cashiers ignore it: the server always
// scopes them to the shop on their login.
let shopTenantId = null;

export function setShopTenantId(id) {
  shopTenantId = id || null;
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
  let url = `${API_URL}${path}`;
  let requestBody = options.body;
  // Shop-scoped requests carry the open shop id, except login and
  // tenant lookups, which must never be scoped to a shop.
  if (shopTenantId && !path.startsWith("/auth/") && !path.startsWith("/tenants/")) {
    if (typeof requestBody === "string" && requestBody) {
      try {
        const parsed = JSON.parse(requestBody);
        if (parsed && typeof parsed === "object" && !parsed.tenantId) {
          parsed.tenantId = shopTenantId;
          requestBody = JSON.stringify(parsed);
        }
      } catch (error) {
        url += (url.includes("?") ? "&" : "?") + `tenantId=${encodeURIComponent(shopTenantId)}`;
      }
    } else {
      url += (url.includes("?") ? "&" : "?") + `tenantId=${encodeURIComponent(shopTenantId)}`;
    }
  }
  const res = await fetch(url, { ...options, body: requestBody, headers });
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
