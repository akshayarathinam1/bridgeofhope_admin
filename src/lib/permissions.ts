import type { Role } from "@/types/api";

/**
 * What each role may do. The navigation, every page and the sample backend read this
 * table; the Django API enforces the same matrix in apps/accounts/permissions.py
 * (docs/backend-contract.md §1). Keep the two in step.
 *
 * Staff ("admin") run the website: content and contact messages, plus donation totals
 * with no donor names. Super Admins also run the money and the governance tools.
 */
export type Capability =
  | "overview.totals"
  | "donations.view"
  | "donations.manage"
  | "donations.export"
  | "subscriptions.manage"
  | "transactions.view"
  | "transactions.refund"
  | "reconciliation.view"
  | "reports.view"
  | "campaigns.manage"
  | "content.manage"
  | "enquiries.manage"
  | "admins.manage"
  | "settings.foundation"
  | "logs.view";

const STAFF: Capability[] = ["overview.totals", "content.manage", "enquiries.manage"];

const MATRIX: Record<Role, Capability[]> = {
  superadmin: [
    ...STAFF,
    "donations.view",
    "donations.manage",
    "donations.export",
    "subscriptions.manage",
    "transactions.view",
    "transactions.refund",
    "reconciliation.view",
    "reports.view",
    "campaigns.manage",
    "admins.manage",
    "settings.foundation",
    "logs.view",
  ],
  admin: STAFF,
};

export function can(role: Role | null | undefined, capability: Capability): boolean {
  return !!role && MATRIX[role].includes(capability);
}

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Super Admin",
  admin: "Staff",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  superadmin: "Everything staff can do, plus donations, monthly donors, reconciliation, logs, users and foundation settings.",
  admin: "Edits the website's programs, gallery and page text, answers contact messages and sees donation totals (no donor names).",
};

export const ROLES = Object.keys(MATRIX) as Role[];
