export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

/** When true, every dashboard API call is answered from in-memory sample data (src/lib/api/mocks) — no backend needed. */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

/**
 * When true, sign-in and everything under auth/ (login, 2FA, /me, refresh, logout) runs on sample
 * data, separately from USE_MOCKS. Defaults to USE_MOCKS when not set.
 */
export const MOCK_AUTH = (process.env.NEXT_PUBLIC_MOCK_AUTH ?? process.env.NEXT_PUBLIC_USE_MOCKS) !== "false";

/**
 * With USE_MOCKS off, path prefixes the Django API doesn't serve yet, still answered from sample
 * data (e.g. "admin/reports,admin/reconciliation"). Remove entries as the backend ships them.
 */
export const MOCK_ROUTES = (process.env.NEXT_PUBLIC_MOCK_ROUTES ?? "")
  .split(",")
  .map((prefix) => prefix.trim().replace(/^\//, ""))
  .filter(Boolean);

export const isMocked = (path: string) => {
  const p = path.replace(/^\//, "");
  const listed = MOCK_ROUTES.some((prefix) => p.startsWith(prefix));
  if (p.startsWith("auth/")) return MOCK_AUTH || listed;
  return USE_MOCKS || listed;
};
