import { format, formatDistanceToNow } from "date-fns";
import type { PaymentMethod } from "@/types/api";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });
const number = new Intl.NumberFormat("en-IN");

/** The admin API returns rupees (`*_inr`), converted from paise server-side. */
export const formatINR = (rupees: number | null | undefined) => inr.format(rupees ?? 0);
export const formatINRCompact = (rupees: number | null | undefined) => inrCompact.format(rupees ?? 0);
export const formatNumber = (value: number) => number.format(value);

export function formatDate(value: string | null | undefined, pattern = "d MMM yyyy"): string {
  if (!value) return "—";
  return format(new Date(value), pattern);
}

export const formatDateTime = (value: string | null | undefined) => formatDate(value, "d MMM yyyy, h:mm a");

export function timeAgo(value: string | null | undefined): string {
  if (!value) return "—";
  return formatDistanceToNow(new Date(value), { addSuffix: true });
}

/** Up to two capital letters for an avatar, e.g. "Meera Iyer" -> "MI". */
export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "?";

/** Short, readable form of a donation UUID; search accepts it too. */
export const shortId = (id: string) => id.slice(0, 8).toUpperCase();

export const METHOD_LABEL: Record<PaymentMethod | "bank_transfer", string> = {
  upi: "UPI", card: "Card", netbanking: "Net banking", wallet: "Wallet", bank_transfer: "Bank / UPI QR",
};

// ---------------------------------------------------------------------------
// Date ranges (YYYY-MM-DD, local time)
// ---------------------------------------------------------------------------

export const isoDate = (d: Date) => format(d, "yyyy-MM-dd");

export type RangePreset = "6m" | "12m" | "fy" | "30d" | "month";

export const RANGE_LABEL: Record<RangePreset, string> = {
  "30d": "Last 30 days",
  month: "This month",
  "6m": "Last 6 months",
  "12m": "Last 12 months",
  fy: "This financial year",
};

export function presetRange(preset: RangePreset, today = new Date()): { from: string; to: string } {
  const to = isoDate(today);
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (preset) {
    case "30d":
      return { from: isoDate(new Date(y, m, today.getDate() - 29)), to };
    case "month":
      return { from: isoDate(new Date(y, m, 1)), to };
    case "6m":
      return { from: isoDate(new Date(y, m - 5, 1)), to };
    case "12m":
      return { from: isoDate(new Date(y, m - 11, 1)), to };
    case "fy":
      return { from: isoDate(new Date(m >= 3 ? y : y - 1, 3, 1)), to };
  }
}
