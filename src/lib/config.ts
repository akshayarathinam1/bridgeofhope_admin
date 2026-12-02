const RAW_API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export const API_BASE_URL =
  typeof window !== "undefined" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1"
    ? RAW_API_BASE_URL.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/, (match, host) =>
        match.replace(host, window.location.hostname),
      )
    : RAW_API_BASE_URL;

/** "true"/"false" from the env var; when unset, sample data only in development, never in a production build. */
const flag = (value: string | undefined) =>
  value === undefined || value === "" ? process.env.NODE_ENV !== "production" : value === "true";

/** When true, every dashboard API call is answered from in-memory sample data (src/lib/api/mocks) — no backend needed. */
export const USE_MOCKS = flag(process.env.NEXT_PUBLIC_USE_MOCKS);

/**
 * When true, sign-in and everything under auth/ (login, 2FA, /me, refresh, logout) runs on sample
 * data, separately from USE_MOCKS. Defaults to USE_MOCKS when not set.
 */
export const MOCK_AUTH = flag(process.env.NEXT_PUBLIC_MOCK_AUTH ?? process.env.NEXT_PUBLIC_USE_MOCKS);

/**
 * With USE_MOCKS off, path prefixes the Django API doesn't serve yet, still answered from sample
 * data (e.g. "admin/reports,admin/reconciliation"). Remove entries as the backend ships them.
 */
/**
 * When true, the sample data starts like a brand-new foundation: no donations, enquiries,
 * programs, photos or logs, and only one Super Admin and one Staff account. For checking what a
 * first-time user sees (empty states and the welcome guide). Sample data only; ignored by Django.
 */
export const MOCK_EMPTY = process.env.NEXT_PUBLIC_MOCK_EMPTY === "true";

export const MOCK_ROUTES =(process.env.NEXT_PUBLIC_MOCK_ROUTES ?? "")
  .split(",")
  .map((prefix) => prefix.trim().replace(/^\//, ""))
  .filter(Boolean);

export const isMocked = (path: string) => {
  const p = path.replace(/^\//, "");
  const listed = MOCK_ROUTES.some((prefix) => p.startsWith(prefix));
  if (p.startsWith("auth/")) return MOCK_AUTH || listed;
  return USE_MOCKS || listed;
};

/**
 * How often (ms) live screens such as Donations re-check the server so a payment that just
 * succeeded flips to "paid" without a page refresh. React Query pauses this while the tab is hidden.
 */
export const LIVE_REFETCH_MS = 5000;
