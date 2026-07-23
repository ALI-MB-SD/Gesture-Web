import { clearToken, getBackendUrl, getToken } from "./auth";

export class ApiError extends Error {
  status: number;
  body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

type Options = {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  auth?: boolean; // default true
};

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const { method = "GET", body, query, signal, auth = true } = opts;

  const base = getBackendUrl();
  const url = new URL(base + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const t = getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      mode: "cors",
    });
  } catch (e) {
    throw new ApiError(
      `Cannot reach ${base}. Check the backend URL, that the device is on the same network, and that the self-signed certificate is trusted.`,
      0,
      e,
    );
  }

  if (res.status === 401 && auth) {
    clearToken();
    // TEMP: auto-redirect to /auth disabled while auth guard is off.
    throw new ApiError("Unauthorized", 401);
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }

  if (!res.ok) {
    let msg = res.statusText || `Request failed (${res.status})`;
    if (data && typeof data === "object" && "detail" in data) {
      const d = (data as Record<string, unknown>).detail;
      if (typeof d === "string") msg = d;
    }
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}
