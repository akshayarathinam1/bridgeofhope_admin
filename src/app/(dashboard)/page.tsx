"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  FileText,
  HandHeart,
  Images,
  IndianRupee,
  LayoutGrid,
  Receipt,
  RefreshCw,
  Repeat,
  RotateCcw,
  Users,
  UsersRound,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DataTable } from "@/components/shared/data-table";
import { DonorCell } from "@/components/shared/detail";
import { EmptyState, ErrorState, Eyebrow, LoadingState, PageHeader, StatCard } from "@/components/shared/page";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { contentApi, fetchDashboard, fetchTrend, reportsApi, volunteersApi } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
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
import type { Kpi, VolunteerApp } from "@/types/api";

export default function DashboardPage() {
  const { can, user } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard });
  const d = dashboard.data;

  const showDonors = can("donations.view");       // Superadmin
  const showTransactions = can("transactions.view"); // Superadmin
  const showVolunteers = can("volunteers.manage");  // Admin (Staff)
  const refreshing = dashboard.isFetching && !!d;

  // Volunteer applications — fetched separately for the admin dashboard card
  const volunteers = useQuery({
    queryKey: ["volunteers", "dashboard"],
    queryFn: () => volunteersApi.list({ status: "", page: 1, search: "" }),
    enabled: showVolunteers,
  });

  function refresh() {
    for (const key of ["dashboard", "trend", "report", "content", "volunteers"]) qc.invalidateQueries({ queryKey: [key] });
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
            {can("reports.view") && (
              <Button variant="outline" asChild>
                <Link href="/reports"><Receipt aria-hidden /> Reports</Link>
              </Button>
            )}
            <Button variant="navy" onClick={refresh}><RefreshCw className={cn(refreshing && "animate-spin")} /> Refresh</Button>
          </>
        }
      />

      {/* ── SUPERADMIN view: Transaction-style KPI cards ──────────────────── */}
      {showDonors && (
        <>
          {dashboard.error ? (
            <Card><ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} /></Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* Gross Volume */}
              <SuperKpiCard
                label="Gross volume"
                icon={<IndianRupee className="size-[18px]" />}
                value={d?.kpis.gross_inr?.value}
                sub="All time"
                footer={d?.kpis.gross_inr && (
                  <span className="text-muted-foreground text-xs">
                    Success rate{" "}
                    <span className="font-semibold text-navy">
                      {d.txn_summary?.success_rate ?? 0}%
                    </span>
                  </span>
                )}
                format={formatINR}
              />
              {/* Net Received */}
              <SuperKpiCard
                label="Net received"
                icon={<HandHeart className="size-[18px]" />}
                value={d?.kpis.net_inr?.value}
                sub="After processed refunds"
                footer={d?.kpis.refunds_inr && (
                  <span className="text-muted-foreground text-xs">
                    Refunded{" "}
                    <span className="font-semibold text-orange">
                      {formatINR(d.kpis.refunds_inr.value)}
                    </span>
                  </span>
                )}
                format={formatINR}
              />
              {/* Transactions count */}
              <SuperKpiCard
                label="Transactions"
                icon={<ArrowLeftRight className="size-[18px]" />}
                value={d?.kpis.total_transactions?.value}
                sub="All time"
                footer={d?.txn_summary && (
                  <span className="text-muted-foreground text-xs">
                    {formatNumber(d.txn_summary.successful_count)} successful{" · "}
                    <span className="font-semibold text-red-500">
                      {d.txn_summary.failed_count} failed
                    </span>
                  </span>
                )}
                format={formatNumber}
              />
              {/* Refunds */}
              <SuperKpiCard
                label="Refunds"
                icon={<RotateCcw className="size-[18px]" />}
                value={d?.kpis.refunds_inr?.value}
                sub="All time · processed"
                footer={d?.txn_summary && (
                  <span className="text-muted-foreground text-xs">
                    Waiting for gateway{" "}
                    <span className="font-semibold text-orange">
                      {formatINR(d.txn_summary.pending_refund_amount)}
                    </span>
                  </span>
                )}
                format={formatINR}
                accent
              />
            </div>
          )}

          {/* Donation trend chart */}
          {can("overview.totals") && (
            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <DonationOverview className="xl:col-span-2" />
              <CauseAllocation />
            </div>
          )}

          {/* Recent Transactions table */}
          <div className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent transactions</CardTitle>
                <CardDescription>Payment Gateway · Razorpay — latest payment attempts.</CardDescription>
                <CardAction><ViewAll href="/transactions" /></CardAction>
              </CardHeader>
              <DataTable
                rows={d?.recent_transactions}
                loading={!d}
                rowKey={(r) => r.id}
                onRowClick={(r) => router.push(`/transactions?open=${r.id}`)}
                rowLabel={(r) => `Open transaction ${r.id}`}
                empty={{ title: "No transactions yet", description: "Payments processed through the gateway will appear here." }}
                columns={[
                  {
                    header: "Transaction",
                    primary: true,
                    cell: (r) => (
                      <span className="flex flex-col">
                        <span className="font-mono text-xs font-semibold text-navy">{r.id}</span>
                        <span className="mt-0.5 text-[11px] text-grey">{r.razorpay_order_id ?? "—"}</span>
                      </span>
                    ),
                  },
                  { header: "Date", cell: (r) => <span className="text-muted-foreground">{formatDate(r.created_at)}</span> },
                  {
                    header: "Donor",
                    primary: true,
                    cell: (r) => <DonorCell name={r.donor_name} anonymous={r.is_anonymous} />,
                  },
                  {
                    header: "Method",
                    cell: (r) => (
                      <span className="rounded-md bg-page px-2 py-1 text-xs font-medium capitalize text-navy">
                        {r.method ?? "—"}
                      </span>
                    ),
                  },
                  {
                    header: "Amount",
                    align: "right",
                    primary: true,
                    cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.amount_inr)}</span>,
                  },
                  { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                ]}
              />
            </Card>
          </div>
        </>
      )}

      {/* ── ADMIN (Staff) view: volunteer + website KPI cards ─────────────── */}
      {!showDonors && (
        <>
          {dashboard.error ? (
            <Card><ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} /></Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="Total funds received" icon={<HandHeart className="size-[18px]" />} kpi={d?.kpis.donations_inr} format={formatINR} />
              <KpiCard label="Unique supporters" icon={<UsersRound className="size-[18px]" />} kpi={d?.kpis.donors} format={formatNumber} />
              <KpiCard label="Successful payments" icon={<Receipt className="size-[18px]" />} kpi={d?.kpis.successful_transactions} format={formatNumber} />
              <KpiCard label="Monthly donors" icon={<Repeat className="size-[18px]" />} kpi={d?.kpis.active_monthly} format={formatNumber} accent unit="active" />
            </div>
          )}

          <div className={cn("mt-6 grid gap-6", showVolunteers && "xl:grid-cols-3")}>
            {can("content.manage") && <WebsiteCard className={showVolunteers ? "xl:col-span-2" : ""} />}

            {showVolunteers && (
              <VolunteersCard volunteers={volunteers.data?.results ?? []} loading={volunteers.isLoading} />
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
  value?: number;
  sub: string;
  footer?: React.ReactNode;
  format: (n: number) => string;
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
            {format(value)}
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

function VolunteersCard({ volunteers, loading }: { volunteers: VolunteerApp[]; loading: boolean }) {
  function parseArea(subject: string) {
    const m = subject.match(/Volunteer Application\s*[–-]\s*(.+)/i);
    return m ? m[1].trim() : "General";
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Volunteer applications</CardTitle>
        <CardDescription>Newest applicants waiting for a response.</CardDescription>
        <CardAction><ViewAll href="/volunteers" /></CardAction>
      </CardHeader>
      {loading ? (
        <LoadingState />
      ) : volunteers.length === 0 ? (
        <EmptyState icon={<Users className="size-6" />} title="No applications yet" description="Volunteer applications from the website will appear here." />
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

function WebsiteCard({ className }: { className?: string }) {
  const programs = useQuery({ queryKey: ["content", "programs"], queryFn: contentApi.programs.list });
  const shown = { is_active: "true", page: 1 };
  const hiddenQ = { is_active: "false", page: 1 };
  const photos = useQuery({ queryKey: ["content", "gallery", shown], queryFn: () => contentApi.gallery.list(shown) });
  const hidden = useQuery({ queryKey: ["content", "gallery", hiddenQ], queryFn: () => contentApi.gallery.list(hiddenQ) });
  const live = programs.data?.filter((p) => p.is_active).length;
  const tiles = [
    { href: "/programs", icon: LayoutGrid, label: "Programs live", value: programs.data && `${live} of ${programs.data.length}` },
    { href: "/gallery", icon: Images, label: "Photos on the site", value: photos.data?.count, note: hidden.data?.count ? `${hidden.data.count} hidden` : undefined },
    { href: "/site-text", icon: FileText, label: "Home & About text", value: "Edit", note: "Hero, impact numbers, team" },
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

// ─── Superadmin — Donation trend chart ──────────────────────────────────────

function DonationOverview({ className }: { className?: string }) {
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
          <CardTitle>Donation overview</CardTitle>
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
          <EmptyState title="No donations in this period" description="Try a longer date range." />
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
  const report = useQuery({ queryKey: ["report", { type: "cause", ...fy }], queryFn: () => reportsApi.get("cause", fy.from, fy.to) });
  const rows = (report.data?.rows ?? [])
    .map((r) => ({ name: String(r.cause), net: Number(r.net_inr) || 0 }))
    .sort((a, b) => b.net - a.net);
  const total = rows.reduce((s, r) => s + r.net, 0);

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
          <EmptyState title="No donations this year yet" />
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
              {rows.map((r, i) => {
                const pct = (r.net / total) * 100;
                return (
                  <li key={r.name}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 text-navy">
                        <span className={cn("size-2 rounded-full", CAUSE_COLORS[i % CAUSE_COLORS.length])} aria-hidden />
                        {r.name}
                      </span>
                      <span className="tabular-nums">
                        <span className="font-semibold text-navy">{pct.toFixed(0)}%</span>
                        <span className="ml-1.5 text-xs text-muted-foreground">{formatINRCompact(r.net)}</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-page" aria-hidden>
                      <div className={cn("h-full rounded-full", CAUSE_COLORS[i % CAUSE_COLORS.length])} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
