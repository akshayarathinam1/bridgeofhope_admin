"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, FilterBar, Pagination, SearchInput } from "@/components/ui/data";
import { ConfirmDialog } from "@/components/ui/overlays";
import { Button, PageHeader, Select, StatusBadge } from "@/components/ui/primitives";
import { subscriptionsApi } from "@/lib/api/endpoints/admin";
import { formatDate, formatINR, humanize } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { SubscriptionItem } from "@/types/api";

const STATUSES = ["active", "authenticated", "created", "paused", "halted", "cancelled", "completed", "expired"];
const ENDED = ["cancelled", "completed", "expired"];

export default function SubscriptionsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [cancelling, setCancelling] = useState<SubscriptionItem | null>(null);

  const query = { page, status, search };
  const list = useQuery({ queryKey: ["subscriptions", query], queryFn: () => subscriptionsApi.list(query), placeholderData: keepPreviousData });
  const cancel = useAction((s: SubscriptionItem) => subscriptionsApi.cancel(s.id), {
    invalidate: [["subscriptions"], ["dashboard"]],
    success: "Monthly donation cancelled. The donor won't be charged again.",
  });

  return (
    <>
      <PageHeader title="Monthly donations" description="Recurring gifts charged through Razorpay subscriptions." />
      <FilterBar>
        <SearchInput onSearch={(q) => { setSearch(q); setPage(1); }} placeholder="Donor, email, subscription ID" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-44">
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
        </Select>
      </FilterBar>

      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(s) => s.id}
        empty="No monthly donations match."
        columns={[
          { header: "Donor", cell: (s) => <div><p>{s.donor_name}</p><p className="text-xs text-muted">{s.donor_email}</p></div> },
          { header: "Campaign", cell: (s) => s.campaign_name },
          { header: "Amount", cell: (s) => `${formatINR(s.amount_inr)}/mo` },
          { header: "Charged", cell: (s) => `${s.paid_cycles} of ${s.total_cycles}` },
          { header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
          { header: "Started", cell: (s) => formatDate(s.created_at) },
          {
            header: "",
            className: "md:text-right",
            cell: (s) =>
              ENDED.includes(s.status) ? (
                s.cancelled_at ? <span className="text-xs text-muted">Ended {formatDate(s.cancelled_at)}</span> : null
              ) : (
                <Button size="sm" variant="secondary" onClick={() => setCancelling(s)}>Cancel</Button>
              ),
          },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel monthly donation?"
        confirmLabel="Cancel donation"
        loading={cancel.isPending}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancelling && cancel.mutate(cancelling, { onSuccess: () => setCancelling(null) })}
        message={
          cancelling && (
            <p>
              {cancelling.donor_name}&apos;s {formatINR(cancelling.amount_inr)}/month gift will stop at Razorpay. Past
              payments are not refunded. The donor would need to sign up again to restart.
            </p>
          )
        }
      />
    </>
  );
}
