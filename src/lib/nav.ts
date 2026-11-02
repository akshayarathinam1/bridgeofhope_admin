import {
  Activity,
  BadgeIndianRupee,
  FileText,
  Flag,
  Images,
  LayoutDashboard,
  Layers,
  Mail,
  Repeat,
  ScrollText,
  Settings,
  ShieldCheck,
  type LucideIcon,
  Users,
  Bell,
} from "lucide-react";
import type { Role } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  /** Served from sample data until the backend endpoint exists. */
  preview?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const BOTH: Role[] = ["admin", "superadmin"];
const SUPER: Role[] = ["superadmin"];

/** Single source of truth for the sidebar and for route access checks. */
export const NAV: NavGroup[] = [
  {
    label: "",
    items: [{ href: "/", label: "Overview", icon: LayoutDashboard, roles: BOTH }],
  },
  {
    label: "Website",
    items: [
      { href: "/gallery", label: "Gallery", icon: Images, roles: BOTH },
      { href: "/programs", label: "Programs", icon: Layers, roles: BOTH },
      { href: "/site-text", label: "Site text", icon: FileText, roles: BOTH },
      { href: "/messages", label: "Contact messages", icon: Mail, roles: BOTH },
    ],
  },
  {
    label: "Giving",
    items: [
      { href: "/donations", label: "Donations", icon: BadgeIndianRupee, roles: SUPER },
      { href: "/subscriptions", label: "Monthly donations", icon: Repeat, roles: SUPER },
      { href: "/campaigns", label: "Campaigns", icon: Flag, roles: SUPER },
      { href: "/reconciliation", label: "Reconciliation", icon: Activity, roles: SUPER, preview: true },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/notifications", label: "Notifications log", icon: Bell, roles: SUPER, preview: true },
      { href: "/users", label: "Users and roles", icon: Users, roles: SUPER },
      { href: "/settings", label: "Settings", icon: Settings, roles: SUPER, preview: true },
      { href: "/audit-log", label: "Audit log", icon: ScrollText, roles: SUPER, preview: true },
    ],
  },
];

export const ACCOUNT_ITEM: NavItem = { href: "/account", label: "My account", icon: ShieldCheck, roles: BOTH };

const ALL_ITEMS = [...NAV.flatMap((g) => g.items), ACCOUNT_ITEM];

export function navFor(role: Role): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter(
    (g) => g.items.length > 0,
  );
}

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_ITEMS.filter((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href))).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
}

export function canAccess(role: Role, pathname: string): boolean {
  const item = findNavItem(pathname);
  return !item || item.roles.includes(role);
}
