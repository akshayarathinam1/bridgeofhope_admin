export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

/** When true, every API call is answered from in-memory sample data (src/lib/api/mocks) — no backend needed. */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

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
  return USE_MOCKS || MOCK_ROUTES.some((prefix) => p.startsWith(prefix));
};
