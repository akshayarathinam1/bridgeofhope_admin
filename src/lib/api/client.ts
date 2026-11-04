import { API_BASE_URL, MOCK_AUTH, isMocked } from "@/lib/config";
import { mockFetch } from "@/lib/api/mocks/backend";

const REFRESH_KEY = "boh_admin_refresh";

// Access token lives only in memory; the refresh token survives reloads.
let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  errors: Record<string, unknown>;

  constructor(status: number, message: string, errors: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }

  /** First field-level message, falling back to the envelope message. */
  get detail(): string {
    for (const [field, value] of Object.entries(this.errors)) {
      // Envelope keys ({success, message, detail}), not form fields.
      if (field === "detail" || field === "message" || field === "success") continue;
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string") return field === "non_field_errors" ? first : `${field}: ${first}`;
    }
    return this.message;
  }
}

export const tokens = {
  setAccess(token: string | null) {
    accessToken = token;
  },
  getRefresh(): string | null {
    try {
      return localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },
  set(access: string, refresh: string) {
    accessToken = access;
    try {
      localStorage.setItem(REFRESH_KEY, refresh);
    } catch {
      // storage blocked — session lasts until reload
    }
  },
  clear() {
    accessToken = null;
    try {
      localStorage.removeItem(REFRESH_KEY);
    } catch {
      // ignore
    }
  },
  onExpired(handler: () => void) {
    onSessionExpired = handler;
  },
};

export async function refreshAccess(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const refresh = tokens.getRefresh();
  if (!refresh) return null;

  refreshPromise = (async () => {
    try {
      const res = MOCK_AUTH
        ? await mockFetch({ method: "POST", path: "auth/token/refresh/", body: { refresh }, token: null })
        : await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh }),
          });
      if (!res.ok) return null;
      const data = (await res.json()) as { access: string; refresh?: string };
      tokens.set(data.access, data.refresh ?? refresh);
      return data.access;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export function buildUrl(path: string, query?: Query): string {
  const url = `${API_BASE_URL}/${path.replace(/^\//, "")}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  auth?: boolean;
  raw?: boolean;
}

async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response> {
  if (isMocked(path)) return mockFetch({ method: opts.method ?? "GET", path, query: opts.query, body: opts.body, token });
  const url = buildUrl(path, opts.query);
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { method: opts.method ?? "GET", headers, body });
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const data = await res.json();
    return new ApiError(res.status, data.message ?? data.detail ?? res.statusText, data.errors ?? data);
  } catch {
    return new ApiError(res.status, res.statusText || "Request failed");
  }
}

/** Raw request with auth + one transparent token refresh on 401. */
export async function request(path: string, opts: RequestOptions = {}): Promise<Response> {
  const useAuth = opts.auth !== false;
  let res = await send(path, opts, useAuth ? accessToken : null);

  if (res.status === 401 && useAuth) {
    const fresh = await refreshAccess();
    if (fresh) {
      res = await send(path, opts, fresh);
    }
    if (res.status === 401) {
      tokens.clear();
      onSessionExpired?.();
    }
  }
  if (!res.ok) throw await toError(res);
  return res;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await request(path, opts);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Download a file response (CSV export, receipt PDF) via a temporary link. In production the
 * backend answers receipt downloads with JSON `{url}` (a short-lived signed storage link) instead
 * of the file, and 202 while the PDF is still being generated.
 */
export async function download(path: string, query?: Query, fallbackName = "download"): Promise<void> {
  const res = await request(path, { query });
  const a = document.createElement("a");

  if (res.headers.get("Content-Type")?.includes("application/json")) {
    const data = (await res.json()) as { url?: string; message?: string };
    if (res.status === 202 || !data.url) throw new ApiError(res.status, data.message ?? "The file isn't ready yet. Try again in a minute.");
    a.href = data.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.click();
    return;
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^";]+)"?/);
  const href = URL.createObjectURL(blob);
  a.href = href;
  a.download = match?.[1] ?? fallbackName;
  a.click();
  URL.revokeObjectURL(href);
}

/** Convert a plain object into multipart form data, skipping undefined and unchanged files. */
export function toFormData(values: Record<string, unknown>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) continue;
    if (value instanceof File) fd.append(key, value);
    else if (value === null) fd.append(key, "");
    else fd.append(key, String(value));
  }
  return fd;
}
