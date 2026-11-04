import type { Role } from "@/types/api";

/**
 * What each role may do. The navigation, every page and the sample backend read this
 * table; the Django API enforces the same matrix in apps/accounts/permissions.py
 * (docs/backend-contract.md §1). Keep the two in step.
 *
 * Staff ("admin") run the website: content, contact messages, and volunteer intake.
 * Super Admins run the money and governance side — they do NOT manage website content.
 */
export type Capability =
  | "overview.totals"
  | "donations.view"
  | "donations.manage"
  | "donations.export"
  | "subscriptions.manage"
  | "transactions.view"
  | "transactions.refund"
  | "reports.view"
  | "campaigns.manage"
  | "content.manage"
  | "enquiries.manage"
  | "volunteers.manage"
  | "admins.manage"
  | "settings.foundation"
  | "logs.view";

/** Capabilities only Staff (admin) holds — website CMS, contact messages, volunteers. */
const STAFF_ONLY: Capability[] = ["content.manage", "enquiries.manage", "volunteers.manage"];

/** Capabilities shared by both roles — dashboard KPIs. */
const SHARED: Capability[] = ["overview.totals"];

const MATRIX: Record<Role, Capability[]> = {
  superadmin: [
    ...SHARED,
    // Finance
    "donations.view",
    "donations.manage",
    "donations.export",
    "subscriptions.manage",
    "transactions.view",
    "transactions.refund",
    "reports.view",
    "campaigns.manage",
    // Governance
    "admins.manage",
    "settings.foundation",
    "logs.view",
    // content.manage / enquiries.manage / volunteers.manage intentionally NOT here
    // — website content and volunteer intake are Staff responsibilities
  ],
  admin: [...SHARED, ...STAFF_ONLY],
};

export function can(role: Role | null | undefined, capability: Capability): boolean {
  return !!role && MATRIX[role].includes(capability);
}

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Super Admin",
  admin: "Staff",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  superadmin: "Manages donations, transactions, monthly donors, campaigns, reports, users and foundation settings.",
  admin: "Edits website content (programs, gallery, text), manages contact messages and volunteer applications.",
};

export const ROLES = Object.keys(MATRIX) as Role[];