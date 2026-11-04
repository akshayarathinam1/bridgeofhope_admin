import {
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

/** Sidebar sections, in display order. A section with no items for the role is hidden. */
export const NAV_GROUPS = ["Overview", "Website", "Management & Finance", "System"] as const;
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
  /** Switched off: left out of the sidebar and search, and its URL sends every role home. */
  off?: boolean;
}

/** Single source for the sidebar, page titles and route access. */
export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutGrid, group: "Overview" },

  // Staff: the public website.
  { href: "/programs", label: "Programs", icon: LayoutDashboard, group: "Website", capability: "content.manage" },
  { href: "/gallery", label: "Gallery", icon: Images, group: "Website", capability: "content.manage" },
  { href: "/site-text", label: "Site text", icon: FileText, group: "Website", capability: "content.manage" },
  { href: "/volunteers", label: "Volunteers", icon: Users, group: "Website", capability: "volunteers.manage", record: (id) => `Volunteer #${id}` },

  { href: "/admins", label: "Admin Management", icon: UsersRound, group: "Management & Finance", capability: "admins.manage" },
  { href: "/donations", label: "Donations", icon: HandHeart, group: "Management & Finance", capability: "donations.view", record: (id) => `Donation #${shortId(id)}` },
  { href: "/subscriptions", label: "Monthly Donations", icon: Repeat, group: "Management & Finance", capability: "subscriptions.manage" },
  { href: "/enquiries", label: "Contact Enquiries", icon: Mail, group: "Management & Finance", capability: "enquiries.manage", record: (id) => `Enquiry #${id}` },

  // Switched off for now; flip `off` to bring a page back.
  { href: "/reports", label: "Reports", icon: BarChart3, group: "System", capability: "reports.view", off: true },
  { href: "/notifications-log", label: "Notifications Log", icon: BellRing, group: "System", capability: "logs.view", off: true },
  { href: "/audit-log", label: "Audit Log", icon: ScrollText, group: "System", capability: "logs.view", off: true },
  // Everyone: their own profile, sign-in sessions and notifications. The Foundation tab inside is Super Admin only.
  { href: "/settings", label: "Settings", icon: Settings, group: "System" },
];

export const navFor = (role: Role) => NAV.filter((item) => !item.off && (!item.capability || can(role, item.capability)));

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV.find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
}

export function canAccess(role: Role, pathname: string): boolean {
  const item = findNavItem(pathname);
  if (item?.off) return false;
  return !item?.capability || can(role, item.capability);
}
