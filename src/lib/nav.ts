import { ArrowLeftRight, BarChart3, HandHeart, LayoutDashboard, Mail, Settings, UsersRound, type LucideIcon } from "lucide-react";
import { can, type Capability } from "@/lib/permissions";
import type { Role } from "@/types/api";

/** Sidebar sections, in display order. */
export const NAV_GROUPS = ["Overview", "Management & Finance", "System"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: NavGroup;
  /** Needed to see the item and open the route; none means every role. */
  capability?: Capability;
}

/** The seven modules. Single source for the sidebar, page titles and route access. */
export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, group: "Overview" },
  { href: "/admins", label: "Admin Management", icon: UsersRound, group: "Management & Finance", capability: "admins.manage" },
  { href: "/donations", label: "Donations", icon: HandHeart, group: "Management & Finance", capability: "donations.view" },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, group: "Management & Finance", capability: "transactions.view" },
  { href: "/enquiries", label: "Contact Enquiries", icon: Mail, group: "Management & Finance", capability: "enquiries.manage" },
  { href: "/reports", label: "Reports", icon: BarChart3, group: "System", capability: "reports.view" },
  { href: "/settings", label: "Settings", icon: Settings, group: "System" },
];

export const navFor = (role: Role) => NAV.filter((item) => !item.capability || can(role, item.capability));

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV.find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
}

export function canAccess(role: Role, pathname: string): boolean {
  const item = findNavItem(pathname);
  return !item?.capability || can(role, item.capability);
}
