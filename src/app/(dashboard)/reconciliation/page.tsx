"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarCheck, PlayCircle, Scale, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList } from "@/components/shared/detail";
import { DetailSheet } from "@/components/shared/overlays";
import { PageHeader, StatCard } from "@/components/shared/page";
import { ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { reconciliationApi } from "@/lib/api/endpoints/admin";
import { formatDate, formatINR } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { ReconciliationRun } from "@/types/api";

function RunStatus({ status }: { status: ReconciliationRun["status"] }) {
  if (status === "matched") return <ToneBadge tone="success">Matched</ToneBadge>;
  if (status === "mismatch") return <ToneBadge tone="failed">Mismatch</ToneBadge>;
  return <ToneBadge tone="pending">Couldn&apos;t run</ToneBadge>;
}

const signed = (n: number) => (n === 0 ? formatINR(0) : `${n > 0 ? "+" : "−"}${formatINR(Math.abs(n))}`);

export default function ReconciliationPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<ReconciliationRun | null>(null);
  const query = { status, page };
  const runs = useQuery({ queryKey: ["reconciliation", query], queryFn: () => reconciliationApi.list(query), placeholderData: keepPreviousData });
  const mismatches = useQuery({ queryKey: ["reconciliation", { status: "mismatch", page: 1 }], queryFn: () => reconciliationApi.list({ status: "mismatch", page: 1 }) });
  const run = useAction(() => reconciliationApi.run(), { invalidate: [["reconciliation"]], success: (r) => r.message });
  const latest = runs.data?.results[0];

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Reconciliation"
        description="Every night the totals we recorded are checked against Razorpay's settlement report. A mismatch usually means a payment whose confirmation never reached us."
        actions={<Button variant="outline" disabled={run.isPending} onClick={() => run.mutate(undefined)}>{run.isPending ? <Spinner /> : <PlayCircle />} Check today now</Button>}
      />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Last check" icon={<CalendarCheck className="size-[18px]" />} loading={!runs.data} value={latest && formatDate(latest.run_date)} sub={latest && (latest.status === "matched" ? "Totals matched" : "Needs a look")} />
        <StatCard label="Days with a mismatch" icon={<TriangleAlert className="size-[18px]" />} accent loading={!mismatches.data} value={mismatches.data?.count} sub="In the checks kept" />
        <StatCard label="Latest difference" icon={<Scale className="size-[18px]" />} loading={!runs.data} value={latest && signed(latest.difference_inr)} sub="Razorpay minus our records" />
      </div>
      <Card>
        <div className="flex px-5 py-4 sm:px-6">
          <Tabs value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <TabsList aria-label="Result">
              <TabsTrigger value="">All days</TabsTrigger>
              <TabsTrigger value="mismatch">Mismatches</TabsTrigger>
              <TabsTrigger value="matched">Matched</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <DataTable
          rows={runs.data?.results}
          loading={runs.isLoading}
          error={runs.error}
          onRetry={() => runs.refetch()}
          rowKey={(r) => r.id}
          onRowClick={setOpen}
          selectedKey={open?.id}
          rowLabel={(r) => `Open check for ${formatDate(r.run_date)}`}
          rowClassName={(r) => (r.status === "mismatch" ? "bg-danger-soft/40" : undefined)}
          empty={{ title: status ? "No days match" : "No checks yet", description: "Checks run every night once the backend's reconciliation task is on." }}
          columns={[
            { header: "Day", primary: true, cell: (r) => <span className="font-medium text-navy">{formatDate(r.run_date)}</span> },
            { header: "Our records", align: "right", cell: (r) => <span className="tabular-nums">{formatINR(r.db_total_inr)}</span>, className: "hidden md:table-cell" },
            { header: "Razorpay", align: "right", cell: (r) => <span className="tabular-nums">{formatINR(r.razorpay_total_inr)}</span>, className: "hidden md:table-cell" },
            { header: "Difference", align: "right", primary: true, cell: (r) => <span className={cn("font-semibold tabular-nums", r.difference_inr !== 0 ? "text-danger" : "text-muted-foreground")}>{signed(r.difference_inr)}</span> },
            { header: "Result", cell: (r) => <RunStatus status={r.status} /> },
          ]}
        />
        <Pagination page={page} count={runs.data?.count ?? 0} onChange={setPage} />
      </Card>
      {open && (
        <DetailSheet open onClose={() => setOpen(null)} title={`Check for ${formatDate(open.run_date)}`} subtitle={open.status === "matched" ? "Totals matched" : `${open.unmatched.length} payment${open.unmatched.length === 1 ? "" : "s"} to look at`}>
          <DetailList
            items={[
              { label: "Result", value: <RunStatus status={open.status} /> },
              { label: "Difference", value: signed(open.difference_inr) },
              { label: "Our records", value: formatINR(open.db_total_inr) },
              { label: "Razorpay", value: formatINR(open.razorpay_total_inr) },
            ]}
          />
          {open.unmatched.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-semibold text-navy">Payments only one side has</h3>
              <ul className="divide-y divide-line rounded-control border">
                {open.unmatched.map((u) => (
                  <li key={u.razorpay_payment_id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]">
                    <span>
                      <span className="block font-mono text-navy">{u.razorpay_payment_id}</span>
                      <span className="text-muted-foreground">{u.side === "razorpay" ? "At Razorpay, missing from our records" : "In our records, missing at Razorpay"}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatINR(u.amount_inr)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] text-muted-foreground">Look the payment up in the Razorpay dashboard. If it was captured, replaying its webhook there records the donation and sends the receipt.</p>
            </div>
          )}
        </DetailSheet>
      )}
    </>
  );
}
