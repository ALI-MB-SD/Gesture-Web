const TOKEN_KEY = "gc_jwt";
const URL_KEY = "gc_backend_url";
const DEFAULT_URL = "http://api.alimb.ir:8443";

export function getBackendUrl(): string {
  if (typeof window === "undefined") return DEFAULT_URL;
  return localStorage.getItem(URL_KEY) || DEFAULT_URL;
}

export function setBackendUrl(url: string) {
  localStorage.setItem(URL_KEY, url.replace(/\/$/, ""));
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/** Returns true if token exists and is not expired. */
export function isAuthenticated(): boolean {
  const t = getToken();
  if (!t) return false;
  const exp = decodeExp(t);
  if (exp == null) return true; // opaque token — trust presence
  return exp * 1000 > Date.now();
}

function decodePayload(token: string): Record<string, unknown> | null {
  try {
    const [, payload] = token.split(".");
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function decodeExp(token: string): number | null {
  const obj = decodePayload(token);
  return obj && typeof obj.exp === "number" ? (obj.exp as number) : null;
}

export function getUsername(): string | null {
  const t = getToken();
  if (!t) return null;
  const p = decodePayload(t);
  if (!p) return null;
  const v = (p.sub ?? p.username ?? p.user ?? p.name) as unknown;
  return typeof v === "string" ? v : null;
}
