"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChartColumn,
  ChartPie,
  CircleX,
  FileText,
  HandHeart,
  ImagePlus,
  Images,
  IndianRupee,
  LayoutGrid,
  Mail,
  Receipt,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState, ErrorState, Eyebrow, LoadingState, PageHeader, StatCard } from "@/components/shared/page";
import { LIVE_REFETCH_MS } from "@/lib/config";
import { StatusBadge } from "@/components/shared/status-badge";
import { WelcomeChecklist, type ChecklistStep } from "@/components/shared/welcome-checklist";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  contentApi,
  fetchCauseAllocation,
  fetchDashboard,
  fetchOverviewStats,
  fetchTrend,
  volunteersApi,
} from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { useOnboarding } from "@/lib/onboarding";
import { cn } from "@/lib/utils";
import {
  RANGE_LABEL,
  formatDate,
  formatINR,
  formatINRCompact,
  formatNumber,
  presetRange,
  timeAgo,
  type RangePreset,
} from "@/lib/format";
import type { DashboardActivity, DashboardAlert, Kpi, VolunteerApp } from "@/types/api";

const SHOWN = { is_active: "true", page: 1 };
const HIDDEN = { is_active: "false", page: 1 };

/**
 * Programs and gallery counts for the Website card and the welcome guide. Both call this, and the
 * shared query keys (under "content", which saving on the Programs/Gallery pages refreshes) mean one fetch.
 */
function useWebsiteContent(enabled: boolean) {
  const programs = useQuery({ queryKey: ["content", "programs"], queryFn: contentApi.programs.list, enabled });
  const photos = useQuery({ queryKey: ["content", "gallery", SHOWN], queryFn: () => contentApi.gallery.list(SHOWN), enabled });
  const hidden = useQuery({ queryKey: ["content", "gallery", HIDDEN], queryFn: () => contentApi.gallery.list(HIDDEN), enabled });
  return { programs, photos, hidden };
}

/**
 * A guide step answered by data: the data decides; if it can't load, opening the step from the
 * guide counts instead. undefined while loading.
 */
function stepDone(data: boolean | undefined, failed: boolean, visited: boolean): boolean | undefined {
  if (data !== undefined) return data;
  return failed ? visited : undefined;
}

export default function DashboardPage() {
  const { can, user } = useSession();
  const qc = useQueryClient();
  // Poll so new enquiries, donations and alerts from the website appear without a reload.
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard, refetchInterval: LIVE_REFETCH_MS });
  const d = dashboard.data;

  const showDonors = can("donations.view");       // Superadmin
  const showVolunteers = can("volunteers.manage") && !showDonors;  // Admin (Staff); Superadmin's view has no volunteers card
  const showWebsite = can("content.manage");
  // Superadmin overview cards: GET admin/dashboard/stats/
  const stats = useQuery({ queryKey: ["dashboard", "stats"], queryFn: fetchOverviewStats, enabled: showDonors });
  const st = stats.data;
  const refreshing = (dashboard.isFetching && !!d) || (stats.isFetching && !!st);
  const noDonationsYet = st ? st.successful_donations.value === 0 && st.donations_inr.value === 0 : undefined;

  // Volunteer applications — fetched separately for the admin dashboard card
  const volunteers = useQuery({
    queryKey: ["volunteers", "dashboard"],
    queryFn: () => volunteersApi.list({ status: "", page: 1, search: "" }),
    enabled: showVolunteers,
  });
  const website = useWebsiteContent(showWebsite);

  // ── First sign-in welcome guide (per user, this browser) ──
  const onboarding = useOnboarding(user?.id);
  const steps: ChecklistStep[] = showDonors
    ? [
        {
          id: "add-staff",
          title: "Add a Staff member",
          description: "Staff look after the website: programs, photos, text and volunteer applications.",
          href: "/admins",
          cta: "Add Staff",
          icon: <UserPlus />,
          done: stepDone(st && st.staff_members > 0, !!stats.error, onboarding.visited("add-staff")),
        },
        {
          id: "foundation",
          title: "Check the foundation's details",
          description: "The foundation's name, contact email, phone, address and logo.",
          href: "/settings?tab=foundation",
          cta: "Open settings",
          icon: <Building2 />,
          done: onboarding.visited("foundation"),
        },
        {
          id: "donations",
          title: "See where donations arrive",
          description: "Every gift made on the website's Donate page shows up on the Donations page.",
          href: "/donations",
          cta: "View donations",
          icon: <HandHeart />,
          done: stepDone(d && (d.kpis.successful_transactions.value > 0 || onboarding.visited("donations")), !!dashboard.error, onboarding.visited("donations")),
        },
      ]
    : showWebsite
    ? [
        {
          id: "program",
          title: "Add your first program",
          description: "Programs are the causes shown on the website, and the ones people can donate to.",
          href: "/programs",
          cta: "Add program",
          icon: <LayoutGrid />,
          done: stepDone(website.programs.data && website.programs.data.length > 0, !!website.programs.error, onboarding.visited("program")),
        },
        {
          id: "gallery",
          title: "Upload gallery photos",
          description: "Photos appear on the website's Gallery page.",
          href: "/gallery",
          cta: "Upload photos",
          icon: <ImagePlus />,
          done: stepDone(
            website.photos.data && website.hidden.data && website.photos.data.count + website.hidden.data.count > 0,
            !!(website.photos.error || website.hidden.error),
            onboarding.visited("gallery"),
          ),
        },
        {
          id: "site-text",
          title: "Review the site text",
          description: "The home page banner, About text and team members.",
          href: "/site-text",
          cta: "Edit site text",
          icon: <FileText />,
          done: onboarding.visited("site-text"),
        },
      ]
    : [];
  // Shown on the first visit only; closing it, or coming back later, hides it for good.
  const showGuide = onboarding.ready && !onboarding.dismissed && onboarding.firstView && steps.length > 0;
  const { markSeen } = onboarding;
  useEffect(() => {
    if (showGuide) markSeen();
  }, [showGuide, markSeen]);

  function refresh() {
    for (const key of ["dashboard", "trend", "causes", "content", "volunteers"]) qc.invalidateQueries({ queryKey: [key] });
  }

  return (
    <>
      <PageHeader
        eyebrow={formatDate(new Date().toISOString(), "EEEE, d MMMM yyyy")}
        title="Overview"
        description={`Welcome back${user?.first_name ? `, ${user.first_name}` : ""}. ${
          showDonors
            ? "Here's a live summary of donations and transactions."
            : showVolunteers
            ? "Here's the latest volunteer applications and website status."
            : "Here's how the foundation is doing."
        }`}
        actions={
          <>
            <Button variant="navy" onClick={refresh}><RefreshCw className={cn(refreshing && "animate-spin")} /> Refresh</Button>
          </>
        }
      />

      {showGuide && (
        <WelcomeChecklist
          name={user?.first_name}
          intro={showDonors ? "Three quick steps to get the foundation's admin set up." : "Three quick steps to get the website ready for visitors."}
          steps={steps}
          onOpenStep={onboarding.markVisited}
          onDismiss={onboarding.dismiss}
        />
      )}

      {/* ── SUPERADMIN view: children, staff, donors, donations ───────────── */}
      {showDonors && (
        <>
          {stats.error ? (
            <Card><ErrorState error={stats.error} onRetry={() => stats.refetch()} /></Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SuperKpiCard
                label="Staff members"
                icon={<UsersRound className="size-[18px]" />}
                value={st?.staff_members}
                sub={st?.staff_members === 0 ? <>No Staff yet. <Link href="/admins" className="font-medium text-orange hover:text-orange-dark">Add one</Link></> : "Active Staff accounts"}
                format={formatNumber}
              />
              <SuperKpiCard
                label="Active donors"
                icon={<HandHeart className="size-[18px]" />}
                value={st?.active_donors}
                sub={noDonationsYet ? "Donors appear once someone gives" : "Gave in the last 12 months"}
                format={formatNumber}
              />
              <SuperKpiCard
                label="Total donations"
                icon={<IndianRupee className="size-[18px]" />}
                value={st?.donations_inr.value}
                sub={noDonationsYet ? "Gifts from the website's Donate page add up here" : "Raised all time, after refunds"}
                footer={st && !noDonationsYet && (
                  <span className="text-xs text-muted-foreground">
                    <span className="font-semibold text-navy">{formatNumber(st.successful_donations.value)}</span> successful donations
                    <span className="mx-1.5 text-line">·</span>
                    <span className="font-semibold text-navy">{formatINRCompact(st.donations_inr.this_month)}</span> this month
                  </span>
                )}
                format={formatINR}
                accent
              />
            </div>
          )}

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <DonationOverview className="xl:col-span-2" noDonationsYet={noDonationsYet} />
            <AlertsCard alerts={d && (d.alerts ?? [])} error={dashboard.error} onRetry={() => dashboard.refetch()} />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ActivityCard activity={d && (d.activity ?? [])} error={dashboard.error} onRetry={() => dashboard.refetch()} className="xl:col-span-2" />
            <CauseAllocation />
          </div>
        </>
      )}

      {/* ── ADMIN (Staff) view: volunteer + website KPI cards ─────────────── */}
      {!showDonors && (
        <>
          {dashboard.error ? (
            <Card><ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} /></Card>
          ) : d && [d.kpis.donations_inr, d.kpis.donors, d.kpis.successful_transactions].every((k) => k.value === 0) ? (
            <Card>
              <EmptyState
                compact
                icon={<HandHeart />}
                title="No donations yet"
                description="Funds received and supporters will show here as soon as people give through the website."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <KpiCard label="Total funds received" icon={<HandHeart className="size-[18px]" />} kpi={d?.kpis.donations_inr} format={formatINR} />
              <KpiCard label="Unique supporters" icon={<UsersRound className="size-[18px]" />} kpi={d?.kpis.donors} format={formatNumber} />
              <KpiCard label="Successful payments" icon={<Receipt className="size-[18px]" />} kpi={d?.kpis.successful_transactions} format={formatNumber} />
            </div>
          )}

          <div className={cn("mt-6 grid gap-6", showVolunteers && "xl:grid-cols-3")}>
            {showWebsite && <WebsiteCard content={website} className={showVolunteers ? "xl:col-span-2" : ""} />}

            {showVolunteers && (
              <VolunteersCard
                volunteers={volunteers.data?.results}
                error={volunteers.error}
                onRetry={() => volunteers.refetch()}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

// ─── Superadmin KPI card ────────────────────────────────────────────────────

function SuperKpiCard({
  label,
  icon,
  value,
  sub,
  footer,
  format,
  accent,
}: {
  label: string;
  icon: React.ReactNode;
  /** A number to format, or text shown as is (e.g. "400+"). Undefined while loading. */
  value?: number | string;
  sub: React.ReactNode;
  footer?: React.ReactNode;
  format?: (n: number) => string;
  accent?: boolean;
}) {
  return (
    <Card className={cn(accent && "border-orange/40 bg-orange/5")}>
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <span className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
        <span className={cn("rounded-lg p-2", accent ? "bg-orange/15 text-orange" : "bg-page text-navy")}>
          {icon}
        </span>
      </CardHeader>
      <CardContent>
        {value === undefined ? (
          <Skeleton className="h-9 w-36" />
        ) : (
          <p className={cn("text-3xl font-bold tabular-nums tracking-tight", accent ? "text-orange" : "text-navy")}>
            {typeof value === "number" && format ? format(value) : value}
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
        {footer && <div className="mt-3 border-t border-line pt-3">{footer}</div>}
      </CardContent>
    </Card>
  );
}

// ─── Staff (admin) KPI card ─────────────────────────────────────────────────

function KpiCard({
  label,
  icon,
  kpi,
  format,
  accent,
  unit = "this month",
}: {
  label: string;
  icon: React.ReactNode;
  kpi?: Kpi;
  format: (n: number) => string;
  accent?: boolean;
  unit?: string;
}) {
  return (
    <StatCard
      label={label}
      icon={icon}
      accent={accent}
      loading={!kpi}
      value={kpi && format(kpi.value)}
      sub="All time"
      footer={kpi && [<>{format(kpi.this_month)} {unit === "active" ? "started this month" : unit}</>, <>{format(kpi.last_month)} last month</>]}
    />
  );
}

// ─── Shared helpers ─────────────────────────────────────────────────────────

function ViewAll({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-medium text-orange hover:text-orange-dark">
      View all <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

// ─── Staff — Volunteer Applications card ────────────────────────────────────

function VolunteersCard({ volunteers, error, onRetry }: { volunteers?: VolunteerApp[]; error: unknown; onRetry: () => void }) {
  function parseArea(subject: string) {
    const m = subject.match(/Volunteer Application\s*[–-]\s*(.+)/i);
    return m ? m[1].trim() : "General";
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Volunteer applications</CardTitle>
        <CardDescription>Newest applicants waiting for a response.</CardDescription>
        {!!volunteers?.length && <CardAction><ViewAll href="/volunteers" /></CardAction>}
      </CardHeader>
      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !volunteers ? (
        <LoadingState />
      ) : volunteers.length === 0 ? (
        <EmptyState
          compact
          icon={<Users />}
          title="No applications yet"
          description="When someone fills in the Get Involved form on the website, their application lands here."
        />
      ) : (
        <ul className="space-y-2.5 px-5 pb-5 sm:px-6">
          {volunteers.slice(0, 5).map((v) => (
            <li key={v.id}>
              <Link href={`/volunteers?open=${v.id}`} className="block rounded-control bg-page/70 p-3.5 transition-colors hover:bg-page">
                <span className="flex items-center justify-between gap-3">
                  <span className={cn("truncate text-sm text-navy", v.status === "new" ? "font-semibold" : "font-medium")}>
                    {v.full_name}
                  </span>
                  <StatusBadge status={v.status} />
                </span>
                <span className="mt-1 block text-[13px] text-muted-foreground">
                  <span className="rounded-md bg-page px-1.5 py-0.5 text-xs font-medium text-navy">
                    {parseArea(v.subject)}
                  </span>
                </span>
                <span className="mt-2 block text-xs text-grey">{timeAgo(v.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ─── Staff — Website status card ────────────────────────────────────────────

function WebsiteCard({ content, className }: { content: ReturnType<typeof useWebsiteContent>; className?: string }) {
  const { programs, photos, hidden } = content;
  const live = programs.data?.filter((p) => p.is_active).length;
  const noPhotos = photos.data && hidden.data && photos.data.count + hidden.data.count === 0;
  const failed = "Couldn't load. Refresh to try again.";
  const tiles: { href: string; icon: typeof LayoutGrid; label: string; value: React.ReactNode; note?: string }[] = [
    {
      href: "/programs",
      icon: LayoutGrid,
      label: "Programs live",
      value: programs.error ? "—" : programs.data && `${live} of ${programs.data.length}`,
      note: programs.error ? failed : programs.data?.length === 0 ? "None yet. Add your first program" : undefined,
    },
    {
      href: "/gallery",
      icon: Images,
      label: "Photos on the site",
      value: photos.error ? "—" : photos.data?.count,
      note: photos.error ? failed : noPhotos ? "None yet. Upload some photos" : hidden.data?.count ? `${hidden.data.count} hidden` : undefined,
    },
    { href: "/site-text", icon: FileText, label: "Home & About text", value: "Edit", note: "Banner, About text, team" },
  ];
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Website</CardTitle>
        <CardDescription>What visitors see on the public site, and where to change it.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="rounded-control bg-page/70 p-4 transition-colors hover:bg-page">
            <t.icon className="size-5 text-orange" aria-hidden />
            <span className="mt-3 block text-[13px] text-muted-foreground">{t.label}</span>
            <span className="mt-0.5 block text-xl font-semibold tabular-nums text-navy">{t.value ?? <Skeleton className="h-7 w-16" />}</span>
            {t.note && <span className="mt-1 block text-xs text-grey">{t.note}</span>}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

// ─── Superadmin — Important alerts ───

function AlertsCard({ alerts, error, onRetry }: { alerts?: DashboardAlert[]; error: unknown; onRetry: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Important alerts</CardTitle>
        <CardDescription>Things that need someone&apos;s attention</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : !alerts ? (
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)
        ) : !alerts.length ? (
          <EmptyState compact icon={<ShieldCheck />} title="All clear" description="No failed payments or unanswered enquiries." />
        ) : (
          alerts.map((a) => (
            <Link
              key={a.kind}
              href={a.href}
              className={cn(
                "flex gap-3 rounded-control border p-3 transition-colors",
                a.tone === "danger" ? "border-danger/25 bg-danger/5 hover:bg-danger/10" : "border-orange/25 bg-orange-soft hover:bg-orange/10",
              )}
            >
              <TriangleAlert className={cn("mt-0.5 size-4 shrink-0", a.tone === "danger" ? "text-danger" : "text-orange")} aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-navy">{a.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{a.body}</span>
              </span>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  );
}

// ─── Superadmin — Recent activity ───

const ACTIVITY_ICON: Record<DashboardActivity["kind"], { icon: React.ReactNode; tone: string }> = {
  donation: { icon: <HandHeart className="size-4" />, tone: "bg-success-soft text-success" },
  payment_failed: { icon: <CircleX className="size-4" />, tone: "bg-danger/10 text-danger" },
  enquiry: { icon: <Mail className="size-4" />, tone: "bg-navy-soft text-navy" },
};

function ActivityCard({
  activity,
  error,
  onRetry,
  className,
}: {
  activity?: DashboardActivity[];
  error: unknown;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
        <CardDescription>Latest donations, failed payments and enquiries</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : !activity ? (
          <div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
        ) : !activity.length ? (
          <EmptyState
            compact
            icon={<Activity />}
            title="Nothing yet"
            description="Donations, failed payments and enquiries from the website will appear here as they come in."
          />
        ) : (
          <ul className="divide-y divide-border">
            {activity.map((a, i) => (
              <li key={`${a.kind}-${a.href}-${i}`}>
                <Link href={a.href} className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 hover:bg-page">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", ACTIVITY_ICON[a.kind].tone)} aria-hidden>
                    {ACTIVITY_ICON[a.kind].icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-navy">{a.title}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{a.body}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Superadmin — Monthly donations chart ──────────────────────────────────────

function DonationOverview({ className, noDonationsYet }: { className?: string; noDonationsYet?: boolean }) {
  const [preset, setPreset] = useState<RangePreset | "custom">("12m");
  const [custom, setCustom] = useState(() => presetRange("6m"));
  const range = preset === "custom" ? custom : presetRange(preset);
  const valid = range.from && range.to && range.from <= range.to;
  const trend = useQuery({ queryKey: ["trend", range], queryFn: () => fetchTrend(range.from, range.to), enabled: !!valid });

  const total = trend.data?.reduce((s, p) => s + p.total_inr, 0) ?? 0;
  const count = trend.data?.reduce((s, p) => s + p.count, 0) ?? 0;
  const best = trend.data?.reduce((a, b) => (b.total_inr > a.total_inr ? b : a), trend.data[0]);

  return (
    <Card className={className}>
      <CardHeader className="flex flex-wrap justify-between">
        <div className="min-w-0">
          <CardTitle>Monthly donations</CardTitle>
          <CardDescription>Net donations received each month</CardDescription>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {preset === "custom" && (
            <>
              <Input type="date" aria-label="From date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className="h-9 w-36" />
              <Input type="date" aria-label="To date" value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className="h-9 w-36" />
            </>
          )}
          <NativeSelect aria-label="Date range" value={preset} onChange={(e) => setPreset(e.target.value as RangePreset | "custom")} className="w-44 [&_select]:h-9">
            {(["6m", "12m", "fy"] as const).map((p) => <NativeSelectOption key={p} value={p}>{RANGE_LABEL[p]}</NativeSelectOption>)}
            <NativeSelectOption value="custom">Custom range</NativeSelectOption>
          </NativeSelect>
        </div>
      </CardHeader>
      <CardContent>
        {trend.error ? (
          <ErrorState error={trend.error} onRetry={() => trend.refetch()} />
        ) : !valid ? (
          <EmptyState title="Choose a start date before the end date" />
        ) : !trend.data ? (
          <Skeleton className="h-80 w-full" />
        ) : count === 0 ? (
          noDonationsYet ? (
            <EmptyState
              icon={<ChartColumn />}
              title="No donations yet"
              description="Once people give through the website's Donate page, each month's total is charted here."
            />
          ) : (
            <EmptyState icon={<ChartColumn />} title="No donations in this period" description="Try a longer date range." />
          )
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p className="text-[26px] font-semibold leading-none tracking-tight tabular-nums text-navy">{formatINR(total)}</p>
              <p className="text-[13px] text-muted-foreground">from {formatNumber(count)} successful donations</p>
            </div>
            <div className="mt-5 h-64 sm:h-72" role="img" aria-label={`Bar chart of net donations per month, ${trend.data.map((p) => `${p.label}: ${formatINR(p.total_inr)}`).join("; ")}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend.data} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#eef0f5" strokeDasharray="4 4" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#5c6565" tickFormatter={(v: string) => v.slice(0, 3)} interval="preserveStartEnd" minTickGap={8} />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="#747e7e" width={56} tickFormatter={(v) => formatINRCompact(v)} />
                  <Tooltip
                    cursor={{ fill: "#f4f5f9" }}
                    formatter={(v, _n, item) => [`${formatINR(Number(v))} from ${item.payload.count} donations`, "Net"]}
                    labelStyle={{ color: "#222a59", fontWeight: 600 }}
                    contentStyle={{ borderRadius: 10, border: "1px solid #e7e9f0", fontSize: 13, boxShadow: "0 8px 24px -12px rgb(34 42 89 / 0.25)" }}
                  />
                  <Bar dataKey="total_inr" fill="#222a59" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {best && (
              <p className="mt-4 flex items-center gap-2 rounded-control bg-page/70 px-3.5 py-2.5 text-[13px] text-muted-foreground">
                <ArrowUpRight className="size-4 shrink-0 text-orange" aria-hidden />
                <span>
                  Best month: <span className="font-medium text-navy">{best.label}</span>, with {formatINR(best.total_inr)} from {formatNumber(best.count)} donations.
                </span>
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Superadmin — Cause allocation ──────────────────────────────────────────

const CAUSE_COLORS = ["bg-navy", "bg-orange", "bg-navy/60", "bg-orange/60", "bg-grey"];

function CauseAllocation() {
  const fy = presetRange("fy");
  // GET admin/dashboard/causes/ — net per cause, sorted largest first, with each cause's share
  const report = useQuery({ queryKey: ["causes", fy], queryFn: () => fetchCauseAllocation(fy.from, fy.to) });
  const rows = (report.data?.causes ?? []).map((c) => ({ name: c.name, net: c.net_inr, pct: c.share, donations: c.donations }));
  const total = report.data?.total_inr ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cause allocation</CardTitle>
        <CardDescription>This financial year, by program</CardDescription>
      </CardHeader>
      <CardContent>
        {report.error ? (
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        ) : !report.data ? (
          <div className="space-y-5 pt-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : total === 0 ? (
          <EmptyState
            compact
            icon={<ChartPie />}
            title="No donations this year yet"
            description="Each program's share of this financial year's donations will show here."
          />
        ) : (
          <>
            <div className="rounded-control bg-page/70 p-4">
              <Eyebrow className="text-muted-foreground">Raised this year</Eyebrow>
              <p className="mt-1 text-xl font-semibold tabular-nums text-navy">{formatINR(total)}</p>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-line" aria-hidden>
                {rows.map((r, i) => <span key={r.name} className={CAUSE_COLORS[i % CAUSE_COLORS.length]} style={{ width: `${(r.net / total) * 100}%` }} />)}
              </div>
            </div>
            <ul className="mt-5 space-y-4">
              {rows.map((r, i) => (
                <li key={r.name} title={`${formatINR(r.net)} from ${formatNumber(r.donations)} donation${r.donations === 1 ? "" : "s"}`}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-navy">
                      <span className={cn("size-2 rounded-full", CAUSE_COLORS[i % CAUSE_COLORS.length])} aria-hidden />
                      {r.name}
                    </span>
                    <span className="tabular-nums">
                      <span className="font-semibold text-navy">{r.pct.toFixed(0)}%</span>
                      <span className="ml-1.5 text-xs text-muted-foreground">{formatINRCompact(r.net)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-page" aria-hidden>
                    <div className={cn("h-full rounded-full", CAUSE_COLORS[i % CAUSE_COLORS.length])} style={{ width: `${r.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
