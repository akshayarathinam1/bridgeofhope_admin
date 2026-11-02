import { format, formatDistanceToNow } from "date-fns";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const inrCompact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** The admin API already returns rupees (`*_inr`), converted from paise server-side. */
export const formatINR = (rupees: number | null | undefined) => inr.format(rupees ?? 0);
export const formatINRCompact = (rupees: number | null | undefined) => inrCompact.format(rupees ?? 0);

export function formatDate(value: string | null | undefined, pattern = "d MMM yyyy"): string {
  if (!value) return "—";
  return format(new Date(value), pattern);
}

export const formatDateTime = (value: string | null | undefined) => formatDate(value, "d MMM yyyy, h:mm a");

export function timeAgo(value: string | null | undefined): string {
  if (!value) return "—";
  return formatDistanceToNow(new Date(value), { addSuffix: true });
}

export function humanize(value: string): string {
  return value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s-]+/g, "-")
    .replace(/^-|-$/g, "");
}
