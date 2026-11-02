"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeIndianRupee, Flag, HandHeart, Images, Layers, Mail, Receipt, Repeat, Users } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DataTable } from "@/components/ui/data";
import { Card, ErrorState, PageHeader, Spinner, StatCard, StatusBadge } from "@/components/ui/primitives";
import { fetchDashboard } from "@/lib/api/endpoints/admin";
import { galleryApi, programsApi } from "@/lib/api/endpoints/content";
import { useSession } from "@/lib/auth/session";
import { formatDate, formatINR, formatINRCompact } from "@/lib/format";

export default function OverviewPage() {
  const { user, isSuperadmin } = useSession();
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard });
  const gallery = useQuery({ queryKey: ["gallery"], queryFn: () => galleryApi.list() });
  const programs = useQuery({ queryKey: ["programs"], queryFn: () => programsApi.list() });

  if (dashboard.error) return <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />;
  if (!dashboard.data) return <Spinner />;
  const { kpis, recent_donations, monthly_trend } = dashboard.data;

  return (
    <>
      <PageHeader
        title={`Welcome back${user?.first_name ? `, ${user.first_name}` : ""}`}
        description={isSuperadmin ? "Everything happening across the site and donations." : "Your website content and messages at a glance."}
      />

      {/* Donation totals only for staff — no donor names (see plan: staff sees aggregates). */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total raised (net)" value={formatINRCompact(kpis.total_raised_inr)} hint={formatINR(kpis.total_raised_inr)} icon={<BadgeIndianRupee className="size-5" />} />
        <StatCard label="Donations" value={kpis.total_donations_count} icon={<HandHeart className="size-5" />} />
        <Link href="/messages"><StatCard label="New messages" value={kpis.new_inquiries_count} hint="Waiting for a reply" icon={<Mail className="size-5" />} /></Link>
        <StatCard label="Active campaigns" value={kpis.active_campaigns_count} icon={<Flag className="size-5" />} />
        {isSuperadmin ? (
          <>
            <StatCard label="Donors" value={kpis.total_donors_count} icon={<Users className="size-5" />} />
            <Link href="/subscriptions"><StatCard label="Active monthly donors" value={kpis.active_subscriptions_count} icon={<Repeat className="size-5" />} /></Link>
            <StatCard label="Receipts not yet sent" value={kpis.pending_receipts_count} icon={<Receipt className="size-5" />} />
          </>
        ) : null}
        <Link href="/gallery"><StatCard label="Gallery photos" value={gallery.data?.length ?? "…"} icon={<Images className="size-5" />} /></Link>
        <Link href="/programs"><StatCard label="Programs" value={programs.data?.length ?? "…"} icon={<Layers className="size-5" />} /></Link>
      </div>

      {isSuperadmin && (
        <div className="mt-8 grid gap-6 lg:grid-cols-5">
          <Card className="p-5 lg:col-span-2">
            <h2 className="mb-4 font-semibold text-ink">Last 6 months</h2>
            {monthly_trend.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted">No paid donations yet.</p>
            ) : (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthly_trend} margin={{ left: 0, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="raised" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#222a59" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#222a59" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#e3e5ee" />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="#646a85" />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#646a85" width={56} tickFormatter={(v) => formatINRCompact(v)} />
                    <Tooltip formatter={(v) => [formatINR(Number(v)), "Raised"]} />
                    <Area type="monotone" dataKey="total_inr" stroke="#222a59" strokeWidth={2} fill="url(#raised)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
          <div className="lg:col-span-3">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-ink">Recent donations</h2>
              <Link href="/donations" className="text-sm text-brand hover:underline">View all</Link>
            </div>
            <DataTable
              rows={recent_donations}
              rowKey={(d) => d.id}
              empty="No donations yet."
              columns={[
                { header: "Donor", cell: (d) => d.donor_name },
                { header: "Campaign", cell: (d) => d.campaign_name },
                { header: "Amount", cell: (d) => formatINR(d.amount_inr) },
                { header: "Status", cell: (d) => <StatusBadge status={d.status} /> },
                { header: "Date", cell: (d) => formatDate(d.paid_at ?? d.created_at) },
              ]}
            />
          </div>
        </div>
      )}
    </>
  );
}
