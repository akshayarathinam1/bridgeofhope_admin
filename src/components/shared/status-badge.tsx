import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

export type Tone = "success" | "pending" | "failed" | "neutral" | "info";

/** Every status value the API returns, with the words and tone shown for it. */
const STATUS: Record<string, [string, Tone]> = {
  paid: ["Paid", "success"],
  success: ["Successful", "success"],
  created: ["Pending", "pending"],
  pending: ["Pending", "pending"],
  failed: ["Failed", "failed"],
  refunded: ["Refunded", "neutral"],
  partially_refunded: ["Part refunded", "neutral"],
  processed: ["Processed", "success"],
  new: ["New", "info"],
  in_progress: ["In progress", "pending"],
  resolved: ["Resolved", "success"],
  active: ["Active", "success"],
  inactive: ["Inactive", "neutral"],
  cancelled: ["Cancelled", "neutral"],
  sent: ["Emailed", "success"],
  generated: ["Not emailed", "pending"],
};

/** A status pill with a leading dot in the colour of its tone. */
export function ToneBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <Badge variant={tone}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const [label, tone] = STATUS[status] ?? [status, "neutral"];
  return <ToneBadge tone={tone}>{label}</ToneBadge>;
}
