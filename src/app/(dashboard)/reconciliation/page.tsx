"use client";

import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { useState } from "react";
import { DataTable, FilterBar } from "@/components/ui/data";
import { Badge, Button, Card, ErrorState, Input, PageHeader, Select, Spinner, StatCard, Tabs } from "@/components/ui/primitives";
import { reconciliationApi } from "@/lib/api/endpoints/preview";
import { formatDateTime, formatINR, humanize } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { WebhookEvent } from "@/types/api";

const KIND_LABEL = {
  missing_locally: "Paid at Razorpay, missing here",
  status_mismatch: "Status differs",
  amount_mismatch: "Amount differs",
};

export default function ReconciliationPage() {
  const [tab, setTab] = useState<"report" | "webhooks">("report");
  return (
    <>
      <PageHeader title="Reconciliation" preview description="Check that Razorpay and our records agree, and fix webhook events that failed." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "report", label: "Razorpay vs records" }, { value: "webhooks", label: "Webhook events" }]} />
      {tab === "report" ? <Report /> : <Webhooks />}
    </>
  );
}

function Report() {
  const [range, setRange] = useState({ from: format(subDays(new Date(), 30), "yyyy-MM-dd"), to: format(new Date(), "yyyy-MM-dd") });
  const report = useQuery({ queryKey: ["reconciliation", range], queryFn: () => reconciliationApi.report(range.from, range.to) });
  const r = report.data;

  return (
    <>
      <FilterBar>
        <Input type="date" aria-label="From" value={range.from} onChange={(e) => setRange((x) => ({ ...x, from: e.target.value }))} className="sm:w-40" />
        <span className="hidden text-muted sm:inline">–</span>
        <Input type="date" aria-label="To" value={range.to} onChange={(e) => setRange((x) => ({ ...x, to: e.target.value }))} className="sm:w-40" />
      </FilterBar>
      {report.error ? (
        <Card><ErrorState error={report.error} onRetry={() => report.refetch()} /></Card>
      ) : !r ? (
        <Card><Spinner label="Comparing with Razorpay" /></Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Razorpay captured" value={formatINR(r.razorpay_total_inr)} hint={`${r.razorpay_count} payments`} />
            <StatCard label="Our records" value={formatINR(r.local_total_inr)} hint={`${r.local_count} donations`} />
            <StatCard label="Difference" value={formatINR(r.razorpay_total_inr - r.local_total_inr)} />
            <StatCard label="Needs attention" value={r.mismatches.length} />
          </div>
          <DataTable
            rows={r.mismatches}
            rowKey={(m) => m.id}
            empty="Everything matches for this period."
            columns={[
              { header: "Problem", cell: (m) => <Badge tone="amber">{KIND_LABEL[m.kind]}</Badge> },
              { header: "Payment", cell: (m) => <span className="font-mono text-xs">{m.razorpay_payment_id}</span> },
              { header: "Razorpay", cell: (m) => `${formatINR(m.razorpay_amount_inr)} · ${m.razorpay_status}` },
              { header: "Ours", cell: (m) => (m.local_status ? `${formatINR(m.local_amount_inr)} · ${humanize(m.local_status)}` : "—") },
              { header: "Captured", cell: (m) => formatDateTime(m.captured_at) },
            ]}
          />
        </div>
      )}
    </>
  );
}

function Webhooks() {
  const [processed, setProcessed] = useState("");
  const query = { processed };
  const list = useQuery({ queryKey: ["webhooks", query], queryFn: () => reconciliationApi.webhooks(query) });
  const reprocess = useAction((e: WebhookEvent) => reconciliationApi.reprocess(e.id), {
    invalidate: [["webhooks"], ["reconciliation"]],
    success: (r) => r.message,
  });

  return (
    <>
      <FilterBar>
        <Select value={processed} onChange={(e) => setProcessed(e.target.value)} className="sm:w-44">
          <option value="">All events</option>
          <option value="false">Failed / unprocessed</option>
          <option value="true">Processed</option>
        </Select>
      </FilterBar>
      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(e) => e.id}
        empty="No webhook events."
        columns={[
          { header: "Event", cell: (e) => <div><p>{e.event_type}</p><p className="font-mono text-xs text-muted">{e.razorpay_event_id}</p></div> },
          { header: "Result", cell: (e) => (e.processed ? <Badge tone="green">Processed</Badge> : <div><Badge tone="red">Failed</Badge><p className="mt-1 text-xs text-danger">{e.processing_error}</p></div>) },
          { header: "Received", cell: (e) => formatDateTime(e.received_at) },
          {
            header: "",
            className: "md:text-right",
            cell: (e) => !e.processed && (
              <Button size="sm" variant="secondary" loading={reprocess.isPending && reprocess.variables?.id === e.id} onClick={() => reprocess.mutate(e)}>Reprocess</Button>
            ),
          },
        ]}
      />
    </>
  );
}
