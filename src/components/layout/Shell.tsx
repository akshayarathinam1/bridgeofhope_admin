"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, LayoutGrid, LogOut, Menu, Settings, WifiOff, X } from "lucide-react";
import { UnsavedChangesGuard } from "@/components/layout/UnsavedChangesGuard";
import { LoadingState } from "@/components/shared/page";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { enquiriesApi, notificationsApi } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { USE_MOCKS } from "@/lib/config";
import { timeAgo } from "@/lib/format";
import { useAction, useOnline } from "@/lib/hooks";
import { NAV_GROUPS, canAccess, findNavItem, navFor, type NavItem } from "@/lib/nav";
import { ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const NEW_ENQUIRIES = { status: "new", page: 1, search: "" };

export function Shell({ children }: { children: ReactNode }) {
  const { status, user, role, can, signOut } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const online = useOnline();
  // Same key as the enquiries page's "New" tab, so the badge updates with it.
  const newEnquiries = useQuery({
    queryKey: ["enquiries", NEW_ENQUIRIES],
    queryFn: () => enquiriesApi.list(NEW_ENQUIRIES),
    enabled: status === "authenticated" && can("enquiries.manage"),
  });

  const allowed = role ? canAccess(role, pathname) : false;

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
    else if (status === "authenticated" && role && !canAccess(role, pathname)) router.replace("/");
  }, [status, role, pathname, router]);

  if (status !== "authenticated" || !role || !allowed) {
    // The only server-rendered element under <body>; extensions tag it too (see app/layout.tsx).
    return <div className="min-h-screen" suppressHydrationWarning><LoadingState label="Checking your session" /></div>;
  }

  const items = navFor(role);
  const current = findNavItem(pathname);
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.username || "";
  const initials = `${(user?.first_name?.[0] ?? user?.username?.[0] ?? "?").toUpperCase()}${user?.last_name?.[0]?.toUpperCase() ?? ""}`;
  const counts: Record<string, number | undefined> = { "/enquiries": newEnquiries.data?.count };

  return (
    <div key="shell" className="min-h-screen md:pl-64">
      {drawerOpen && <div className="fixed inset-0 z-40 bg-navy/40 md:hidden" onClick={() => setDrawerOpen(false)} aria-hidden />}

      <aside
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-navy text-white transition-transform md:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* The logo's navy lettering needs a white ground. */}
        <div className="flex shrink-0 items-center gap-2 px-4 pb-2 pt-5">
          <Link
            href="/"
            onClick={() => setDrawerOpen(false)}
            aria-label="Bridge of Hope Foundation, dashboard home"
            className="flex min-w-0 flex-1 items-center justify-center rounded-panel bg-white px-4 py-3 shadow-lg shadow-black/10"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-11 w-auto" />
          </Link>
          <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="text-white/70 hover:bg-white/10 hover:text-white md:hidden">
            <X className="size-5" />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3">
          {NAV_GROUPS.map((group) => {
            const groupItems = items.filter((item) => item.group === group);
            if (!groupItems.length) return null;
            return (
              <div key={group} className="mt-6">
                <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/40">{group}</p>
                <div className="space-y-0.5">
                  {groupItems.map((item) => (
                    <NavLink key={item.href} item={item} count={counts[item.href]} active={current?.href === item.href} onNavigate={() => setDrawerOpen(false)} />
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3">
          <div className="flex items-center gap-3 rounded-panel bg-white/[0.06] p-2.5">
            <Avatar aria-hidden className="size-9 after:hidden">
              <AvatarFallback className="bg-orange text-xs font-semibold text-white">{initials}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block truncate text-xs text-white/55">{ROLE_LABEL[role]}</span>
            </span>
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Log out" title="Log out" className="text-white/60 hover:bg-white/10 hover:text-white">
              <LogOut aria-hidden />
            </Button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/85 px-4 backdrop-blur sm:px-6 lg:px-8">
        <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setDrawerOpen(true)} className="-ml-1 md:hidden">
          <Menu className="size-5" />
        </Button>
        <p className="flex min-w-0 flex-1 items-center gap-2 truncate text-sm text-muted-foreground">
          <LayoutGrid className="hidden size-4 text-grey sm:block" aria-hidden />
          <span className="hidden sm:inline">Portal</span>
          <span className="hidden text-grey/60 sm:inline" aria-hidden>/</span>
          <span className="font-medium text-navy">{current?.label ?? "Dashboard"}</span>
        </p>
        {USE_MOCKS && (
          <span title="Every number on these pages comes from sample data in the browser, not the foundation's database." className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground sm:inline-flex">
            <span className="size-1.5 rounded-full bg-orange" aria-hidden /> Sample data
          </span>
        )}
        <Notifications />
        <Separator orientation="vertical" className="hidden h-8! sm:block" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Account menu" className="flex items-center gap-2.5 rounded-control p-1 outline-none hover:bg-page focus-visible:ring-3 focus-visible:ring-ring/50">
              <Avatar aria-hidden className="after:hidden">
                <AvatarFallback className="bg-navy text-xs font-semibold text-white">{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block text-sm font-medium text-navy">{name}</span>
                <span className="block text-xs text-muted-foreground">{ROLE_LABEL[role]}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <p className="font-medium text-navy">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings className="text-grey" aria-hidden /> Profile settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={signOut}>
              <LogOut className="text-grey" aria-hidden /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {!online && (
        <p role="status" className="sticky top-16 z-20 flex items-center justify-center gap-2 bg-pending-soft px-4 py-2 text-[13px] font-medium text-pending">
          <WifiOff className="size-4" aria-hidden /> You&apos;re offline. Changes won&apos;t save until the connection is back.
        </p>
      )}
      <UnsavedChangesGuard />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Suspense fallback={<LoadingState />}>{children}</Suspense>
      </main>
    </div>
  );
}

function NavLink({ item, active, count, onNavigate }: { item: NavItem; active: boolean; count?: number; onNavigate: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-10 items-center gap-3 rounded-control px-3 text-sm transition-colors",
        active ? "bg-white/10 font-medium text-white" : "text-white/65 hover:bg-white/[0.06] hover:text-white",
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-orange" aria-hidden />}
      <item.icon className={cn("size-[18px] shrink-0", active && "text-orange")} aria-hidden />
      <span className="flex-1">{item.label}</span>
      {!!count && (
        <span className="rounded-full bg-orange px-1.5 py-0.5 text-[10.5px] font-semibold leading-none text-white">
          {count > 99 ? "99+" : count}
          <span className="sr-only"> new</span>
        </span>
      )}
    </Link>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const feed = useQuery({ queryKey: ["notifications"], queryFn: notificationsApi.list, refetchInterval: 30_000 });
  const markAll = useAction(notificationsApi.markAllRead, { invalidate: [["notifications"]] });
  const unread = feed.data?.filter((n) => !n.read).length ?? 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative">
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange px-1 text-[10px] font-semibold leading-none text-white" aria-hidden>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Notifications" className="w-[min(22rem,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-semibold text-navy">Notifications</p>
          {unread > 0 && (
            <Button variant="link" size="sm" onClick={() => markAll.mutate(undefined)} className="h-auto px-0 text-navy">
              Mark all as read
            </Button>
          )}
        </div>
        {!feed.data?.length ? (
          <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">{feed.isLoading ? "Loading…" : "Nothing new."}</p>
        ) : (
          <ul className="max-h-96 divide-y divide-border overflow-y-auto">
            {feed.data.map((n) => (
              <li key={n.id}>
                <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-page">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : n.kind === "payment_failed" ? "bg-danger" : "bg-orange")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2">
                      <span className={cn("text-sm text-navy", !n.read && "font-medium")}>{n.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{n.body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
