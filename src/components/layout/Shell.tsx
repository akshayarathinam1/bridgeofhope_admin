"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, LogOut, Settings, WifiOff } from "lucide-react";
import { CommandMenu } from "@/components/layout/CommandMenu";
import { UnsavedChangesGuard } from "@/components/layout/UnsavedChangesGuard";
import { LoadingState } from "@/components/shared/page";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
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
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { enquiriesApi, notificationsApi, volunteersApi } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { LIVE_REFETCH_MS, USE_MOCKS } from "@/lib/config";
import { timeAgo } from "@/lib/format";
import { useAction, useOnline } from "@/lib/hooks";
import { NAV_GROUPS, canAccess, findNavItem, navFor, type NavItem } from "@/lib/nav";
import { ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const NEW_ENQUIRIES = { status: "new", page: 1, search: "" };
const NEW_VOLUNTEERS = { status: "new", page: 1, search: "" };
const APP_NAME = "Bridge of Hope Admin";

/** The sidebar's open/collapsed choice, saved by SidebarProvider in the `sidebar_state` cookie. */
const sidebarWasOpen = () => !/(?:^|;\s*)sidebar_state=false/.test(document.cookie);

export function Shell({ children }: { children: ReactNode }) {
  const { status, user, role, can, signOut } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const online = useOnline();
  // Read once on the client: the shell only renders after the session check, never on the server.
  const [defaultOpen] = useState(() => (typeof document === "undefined" ? true : sidebarWasOpen()));
  // Same key as the enquiries page's "New" tab, so the badge updates with it.
  const newEnquiries = useQuery({
    queryKey: ["enquiries", NEW_ENQUIRIES],
    queryFn: () => enquiriesApi.list(NEW_ENQUIRIES),
    enabled: status === "authenticated" && can("enquiries.manage"),
    // Poll so messages sent from the website's Contact page show up without a reload.
    refetchInterval: LIVE_REFETCH_MS,
  });
  // Same key as the volunteers page's "New" tab, so the badge updates with it.
  const newVolunteers = useQuery({
    queryKey: ["volunteers", NEW_VOLUNTEERS],
    queryFn: () => volunteersApi.list(NEW_VOLUNTEERS),
    enabled: status === "authenticated" && can("volunteers.manage"),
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
  const counts: Record<string, number | undefined> = { "/enquiries": newEnquiries.data?.count, "/volunteers": newVolunteers.data?.count };

  return (
    <SidebarProvider key="shell" defaultOpen={defaultOpen}>
      <Sidebar collapsible="icon" className="border-r-0">
        <SidebarHeader className="px-3 pt-4 pb-2 group-data-[collapsible=icon]:px-2">
          {/* The logo's navy lettering needs a white ground. */}
          <Link
            href="/"
            aria-label="Bridge of Hope Foundation, dashboard home"
            className="flex items-center justify-center rounded-panel bg-white px-4 py-3 shadow-lg shadow-black/10 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:p-1"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-11 w-auto group-data-[collapsible=icon]:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.png" alt="" className="hidden size-6 object-contain group-data-[collapsible=icon]:block" />
          </Link>
        </SidebarHeader>

        <SidebarContent>
          {NAV_GROUPS.map((group) => {
            const groupItems = items.filter((item) => item.group === group);
            if (!groupItems.length) return null;
            return (
              <SidebarGroup key={group}>
                <SidebarGroupLabel className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45">{group}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {groupItems.map((item) => (
                      <NavLink key={item.href} item={item} count={counts[item.href]} active={current?.href === item.href} />
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })}
        </SidebarContent>

        <SidebarFooter className="p-3 group-data-[collapsible=icon]:p-2">
          <div className="flex items-center gap-3 rounded-panel bg-white/[0.06] p-2.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
            <Avatar aria-hidden className="size-9 after:hidden group-data-[collapsible=icon]:size-8">
              <AvatarFallback className="bg-orange text-xs font-semibold text-white">{initials}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 leading-tight text-white group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block truncate text-xs text-white/55">{ROLE_LABEL[role]}</span>
            </span>
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Log out" title="Log out" className="text-white/60 hover:bg-white/10 hover:text-white group-data-[collapsible=icon]:hidden">
              <LogOut aria-hidden />
            </Button>
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0 bg-page">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <SidebarTrigger aria-label="Toggle menu (Ctrl+B)" title="Toggle menu (Ctrl+B)" className="-ml-1 size-9" />
          <Separator orientation="vertical" className="hidden h-6! sm:block" />
          <Suspense fallback={<span className="flex-1 text-sm font-medium text-navy">{current?.label}</span>}>
            <PageTrail item={current} />
          </Suspense>
          <CommandMenu />
          {USE_MOCKS && (
            <span title="Every number on these pages comes from sample data in the browser, not the foundation's database." className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground xl:inline-flex">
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

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<LoadingState />}>{children}</Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

/**
 * Breadcrumb in the top bar and the browser tab title: the module, then the open record (?open=)
 * when there is one. Separate from Shell because reading the URL needs a Suspense boundary.
 */
function PageTrail({ item }: { item: NavItem | undefined }) {
  const open = useSearchParams().get("open");
  const label = item?.label ?? "Dashboard";
  const record = open && item?.record ? item.record(open) : null;

  useEffect(() => {
    const title = [record, label, APP_NAME].filter(Boolean).join(" · ");
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    // Next writes the root layout's title back on every navigation; put ours back when it does.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [record, label]);

  const crumbs: { label: string; href?: string }[] = [
    ...(item && item.href !== "/" ? [{ label: "Dashboard", href: "/" }] : []),
    { label, href: record ? item?.href : undefined },
    ...(record ? [{ label: record }] : []),
  ];

  return (
    <Breadcrumb className="min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap text-sm">
        {crumbs.map((crumb, i) => (
          <Fragment key={crumb.label}>
            {i > 0 && <BreadcrumbSeparator className={cn(i < crumbs.length - 1 && "hidden sm:list-item")} />}
            <BreadcrumbItem className={cn("min-w-0", i < crumbs.length - 1 && "hidden sm:inline-flex")}>
              {crumb.href ? (
                <BreadcrumbLink asChild>
                  <Link href={crumb.href}>{crumb.label}</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage className="truncate font-medium text-navy">{crumb.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function NavLink({ item, active, count }: { item: NavItem; active: boolean; count?: number }) {
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        tooltip={item.label}
        className="h-10 gap-3 rounded-lg px-3 text-[14px] text-white/80 hover:text-white data-active:bg-white/10 data-active:font-medium data-active:text-white data-active:[&_svg]:text-orange"
      >
        <Link href={item.href} onClick={() => isMobile && setOpenMobile(false)} aria-current={active ? "page" : undefined}>
          <item.icon className="size-[18px]!" aria-hidden />
          <span>{item.label}</span>
        </Link>
      </SidebarMenuButton>
      {!!count && (
        <SidebarMenuBadge className="top-2.5 rounded-full bg-orange text-[10.5px] font-semibold text-white peer-hover/menu-button:text-white">
          {count > 99 ? "99+" : count}
          <span className="sr-only"> new</span>
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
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
