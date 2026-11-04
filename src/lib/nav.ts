import {
  ArrowLeftRight,
  BarChart3,
  BellRing,
  FileText,
  HandHeart,
  Images,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  Repeat,
  ScrollText,
  Settings,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { shortId } from "@/lib/format";
import { can, type Capability } from "@/lib/permissions";
import type { Role } from "@/types/api";

/** Sidebar sections, in display order. */
export const NAV_GROUPS = ["Overview", "Website", "Finance", "Governance"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: NavGroup;
  /** Needed to see the item and open the route; none means every role. */
  capability?: Capability;
  /** How a record opened with ?open=<id> is named in the breadcrumb and tab title. */
  record?: (id: string) => string;
}

/** Single source for the sidebar, page titles and route access. */
export const NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, group: "Overview" },

  { href: "/programs", label: "Programs", icon: LayoutGrid, group: "Website", capability: "content.manage" },
  { href: "/gallery", label: "Gallery", icon: Images, group: "Website", capability: "content.manage" },
  { href: "/site-text", label: "Site text", icon: FileText, group: "Website", capability: "content.manage" },
  { href: "/enquiries", label: "Contact messages", icon: Mail, group: "Website", capability: "enquiries.manage", record: (id) => `Message #${id}` },
  { href: "/volunteers", label: "Volunteers", icon: Users, group: "Website", capability: "volunteers.manage", record: (id) => `Volunteer #${id}` },

  { href: "/donations", label: "Donations", icon: HandHeart, group: "Finance", capability: "donations.view", record: (id) => `Donation #${shortId(id)}` },
  { href: "/subscriptions", label: "Monthly donations", icon: Repeat, group: "Finance", capability: "subscriptions.manage" },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, group: "Finance", capability: "transactions.view", record: (id) => `Transaction ${id}` },
  { href: "/reports", label: "Reports", icon: BarChart3, group: "Finance", capability: "reports.view" },

  { href: "/notifications-log", label: "Notifications log", icon: BellRing, group: "Governance", capability: "logs.view" },
  { href: "/audit-log", label: "Audit log", icon: ScrollText, group: "Governance", capability: "logs.view" },
  { href: "/admins", label: "Users and roles", icon: UsersRound, group: "Governance", capability: "admins.manage" },
  // Everyone: their own profile, password and sessions. The Foundation tab inside is Super Admin only.
  { href: "/settings", label: "Settings", icon: Settings, group: "Governance" },
];

export const navFor = (role: Role) => NAV.filter((item) => !item.capability || can(role, item.capability));

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV.find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
}

export function canAccess(role: Role, pathname: string): boolean {
  const item = findNavItem(pathname);
  return !item?.capability || can(role, item.capability);
}
