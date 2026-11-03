import type { Role } from "@/types/api";

/**
 * What each role may do. The navigation, every page and the sample backend read this
 * table; the Django API must enforce the same matrix (docs/backend-contract.md §1).
 */
export type Capability =
  | "donations.view"
  | "donations.manage"
  | "transactions.view"
  | "transactions.refund"
  | "enquiries.manage"
  | "reports.view"
  | "admins.manage"
  | "settings.foundation";

const MATRIX: Record<Role, Capability[]> = {
  superadmin: [
    "donations.view",
    "donations.manage",
    "transactions.view",
    "transactions.refund",
    "enquiries.manage",
    "reports.view",
    "admins.manage",
    "settings.foundation",
  ],
  admin: ["donations.view", "donations.manage", "transactions.view", "enquiries.manage", "reports.view"],
};

export function can(role: Role | null | undefined, capability: Capability): boolean {
  return !!role && MATRIX[role].includes(capability);
}

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Super Admin",
  admin: "Admin",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  superadmin: "Full access, including refunds, administrator accounts and foundation settings.",
  admin: "Manages donations and enquiries, views transactions and runs reports.",
};

export const ROLES = Object.keys(MATRIX) as Role[];
