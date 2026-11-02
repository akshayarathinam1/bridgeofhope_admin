"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { HeartHandshake, LogOut, Menu, X } from "lucide-react";
import { Spinner, cx } from "@/components/ui/primitives";
import { useSession } from "@/lib/auth/session";
import { ACCOUNT_ITEM, canAccess, navFor, type NavItem } from "@/lib/nav";

export function Shell({ children }: { children: ReactNode }) {
  const { status, user, role, signOut } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const allowed = role ? canAccess(role, pathname) : false;

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
    else if (status === "authenticated" && role && !canAccess(role, pathname)) router.replace("/");
  }, [status, role, pathname, router]);

  if (status !== "authenticated" || !role || !allowed) {
    // The only server-rendered element under <body>; extensions tag it too (see app/layout.tsx).
    return <div className="min-h-screen" suppressHydrationWarning><Spinner label="Checking your session" /></div>;
  }

  const groups = navFor(role);
  const isActive = (item: NavItem) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));
  const link = (item: NavItem) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={() => setMenuOpen(false)}
      className={cx(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        isActive(item) ? "bg-white/12 font-medium text-white" : "text-white/70 hover:bg-white/6 hover:text-white",
      )}
    >
      <item.icon className="size-4 shrink-0" />
      <span className="flex-1">{item.label}</span>
      {item.preview && <span className="size-1.5 rounded-full bg-accent" title="Preview data" />}
    </Link>
  );

  return (
    <div className="min-h-screen md:pl-64">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:hidden">
        <span className="flex items-center gap-2 font-semibold text-ink">
          <HeartHandshake className="size-5 text-brand" /> Bridge of Hope
        </span>
        <button type="button" aria-label="Open menu" onClick={() => setMenuOpen(true)} className="rounded-md p-2 hover:bg-subtle">
          <Menu className="size-5" />
        </button>
      </header>

      {menuOpen && <div className="fixed inset-0 z-40 bg-ink/40 md:hidden" onClick={() => setMenuOpen(false)} />}

      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-brand transition-transform md:translate-x-0",
          menuOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <span className="flex items-center gap-2 font-semibold text-white">
            <HeartHandshake className="size-5 text-accent" /> Bridge of Hope
          </span>
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="text-white/70 md:hidden">
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
          {groups.map((g) => (
            <div key={g.label || "main"} className="space-y-1">
              {g.label && <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-white/40">{g.label}</p>}
              {g.items.map(link)}
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          {link(ACCOUNT_ITEM)}
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user?.first_name || user?.username}</p>
              <p className="text-xs text-white/50">{role === "superadmin" ? "Superadmin" : "Staff"}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-8">{children}</main>
    </div>
  );
}
