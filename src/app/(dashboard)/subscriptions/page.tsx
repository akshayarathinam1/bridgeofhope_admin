"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList, DonorCell } from "@/components/shared/detail";
import { SearchInput } from "@/components/shared/filters";
import { ConfirmDialog, DetailSheet } from "@/components/shared/overlays";
import { PageHeader } from "@/components/shared/page";
import { ToneBadge, type Tone } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { subscriptionsApi } from "@/lib/api/endpoints/admin";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { Subscription, SubscriptionStatus } from "@/types/api";

const STATUS_LABEL: Record<SubscriptionStatus, [string, Tone]> = {
  created: ["Not started", "pending"],
  authenticated: ["Mandate approved", "pending"],
  active: ["Active", "success"],
  paused: ["Paused", "pending"],
  halted: ["Payments failing", "failed"],
  cancelled: ["Cancelled", "neutral"],
  completed: ["Completed", "neutral"],
  expired: ["Expired", "neutral"],
};

const FILTERS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "halted", label: "Failing" },
  { value: "cancelled", label: "Cancelled" },
];

const cancellable = (s: Subscription) => !["cancelled", "completed", "expired"].includes(s.status);

export default function SubscriptionsPage() {
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Subscription | null>(null);
  const query = { ...filters, page };
  const list = useQuery({ queryKey: ["subscriptions", query], queryFn: () => subscriptionsApi.list(query), placeholderData: keepPreviousData });
  const onSearch = useCallback((search: string) => {
    setFilters((f) => ({ ...f, search }));
    setPage(1);
  }, []);
  const current = open && (list.data?.results.find((s) => s.id === open.id) ?? open);

  return (
    <>
      <PageHeader eyebrow="Finance" title="Monthly donations" description="Donors who give every month through a Razorpay subscription. Each month's charge also appears under Donations." />
      <Card>
        <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex-1 sm:[&>div]:w-full">
            <SearchInput onSearch={onSearch} label="Search monthly donations" placeholder="Search by donor or subscription ID" />
          </div>
          <Tabs value={filters.status} onValueChange={(status) => { setFilters((f) => ({ ...f, status })); setPage(1); }}>
            <TabsList aria-label="Status">
              {FILTERS.map((f) => <TabsTrigger key={f.value} value={f.value}>{f.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        </div>
        <DataTable
          rows={list.data?.results}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(s) => s.id}
          onRowClick={setOpen}
          selectedKey={current?.id}
          rowLabel={(s) => `Open monthly donation from ${s.donor_name}`}
          empty={{ title: filters.status || filters.search ? "No monthly donations match" : "No monthly donors yet" }}
          columns={[
            { header: "Donor", primary: true, cell: (s) => <DonorCell name={s.donor_name} anonymous={false} monthly /> },
            { header: "Amount", align: "right", primary: true, cell: (s) => <span className="font-semibold">{formatINR(s.amount_inr)}<span className="text-xs font-normal text-muted-foreground"> /mo</span></span> },
            { header: "Cause", cell: (s) => <span className="rounded-md bg-page px-2 py-1 text-xs font-medium text-navy">{s.campaign_name}</span> },
            { header: "Months paid", align: "right", cell: (s) => <span className="tabular-nums">{s.paid_cycles}</span>, className: "hidden md:table-cell" },
            { header: "Started", cell: (s) => <span className="text-muted-foreground">{formatDate(s.created_at)}</span>, className: "hidden lg:table-cell" },
            { header: "Status", cell: (s) => <SubscriptionStatusBadge status={s.status} /> },
          ]}
        />
        <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />
      </Card>
      {current && <SubscriptionPanel subscription={current} onClose={() => setOpen(null)} />}
    </>
  );
}

function SubscriptionStatusBadge({ status }: { status: SubscriptionStatus }) {
  const [label, tone] = STATUS_LABEL[status] ?? [status, "neutral"];
  return <ToneBadge tone={tone}>{label}</ToneBadge>;
}

function SubscriptionPanel({ subscription: s, onClose }: { subscription: Subscription; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const cancel = useAction(() => subscriptionsApi.cancel(s.id), { invalidate: [["subscriptions"], ["dashboard"]], success: (r) => r.message });
  return (
    <DetailSheet
      open
      onClose={onClose}
      title={s.donor_name}
      subtitle={`${formatINR(s.amount_inr)} a month to ${s.campaign_name}`}
      footer={cancellable(s) && <Button variant="destructive" onClick={() => setConfirm(true)}>Cancel monthly donation</Button>}
    >
      <DetailList
        items={[
          { label: "Status", value: <SubscriptionStatusBadge status={s.status} /> },
          { label: "Amount", value: `${formatINR(s.amount_inr)} a month` },
          { label: "Donor email", value: s.donor_email },
          { label: "Cause", value: s.campaign_name },
          { label: "Months paid", value: s.total_cycles ? `${s.paid_cycles} of ${s.total_cycles}` : `${s.paid_cycles} (until cancelled)` },
          { label: "Total given", value: formatINR(s.paid_cycles * s.amount_inr) },
          { label: "Started", value: formatDateTime(s.created_at) },
          { label: "Cancelled", value: s.cancelled_at ? formatDateTime(s.cancelled_at) : "–" },
          { label: "Razorpay subscription", value: <span className="font-mono text-[12.5px]">{s.razorpay_subscription_id}</span>, wide: true },
        ]}
      />
      {s.status === "halted" && (
        <p className="mt-6 rounded-control bg-danger-soft px-3 py-2 text-[13px] text-danger">Razorpay stopped retrying after several failed charges. Contact the donor to update their card or UPI mandate.</p>
      )}
      <ConfirmDialog
        open={confirm}
        title={`Cancel ${s.donor_name}'s monthly donation?`}
        confirmLabel="Cancel monthly donation"
        loading={cancel.isPending}
        onClose={() => setConfirm(false)}
        onConfirm={() => cancel.mutate(undefined, { onSuccess: () => setConfirm(false) })}
        message="Razorpay stops charging them from the next month. Past donations and receipts aren't affected. Only do this if the donor asked."
      />
    </DetailSheet>
  );
}
