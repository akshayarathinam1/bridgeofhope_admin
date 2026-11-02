export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

/** When true, every API call is answered from in-memory sample data (src/lib/api/mocks) — no backend needed. */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";
