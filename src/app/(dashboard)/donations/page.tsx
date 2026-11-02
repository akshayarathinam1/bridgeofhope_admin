"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, FileDown, RefreshCw, RotateCcw, Send } from "lucide-react";
import { useState } from "react";
import { DataTable, FilterBar, Pagination, SearchInput } from "@/components/ui/data";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { Badge, Button, Field, Input, PageHeader, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { campaignsApi, donationsApi, receiptsApi } from "@/lib/api/endpoints/admin";
import { formatDate, formatDateTime, formatINR, humanize } from "@/lib/format";
import { errorMessage, useAction } from "@/lib/hooks";
import type { DonationDetail } from "@/types/api";
import { toast } from "sonner";

const STATUSES = ["paid", "created", "failed", "refunded", "partially_refunded"];

export default function DonationsPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ status: "", frequency: "", campaign__slug: "", from_date: "", to_date: "", search: "" });
  const [openId, setOpenId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const query = { ...filters, page };
  const list = useQuery({ queryKey: ["donations", query], queryFn: () => donationsApi.list(query), placeholderData: keepPreviousData });
  const campaigns = useQuery({ queryKey: ["campaigns", "all"], queryFn: () => campaignsApi.list({}) });

  const set = (key: keyof typeof filters) => (value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  async function exportCsv() {
    setExporting(true);
    try {
      const { search: _search, ...exportFilters } = filters; // export endpoint ignores search
      void _search;
      await donationsApi.exportCsv(exportFilters);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Donations"
        description="Every donation, with refunds and 80G receipts."
        actions={<Button variant="secondary" icon={<Download className="size-4" />} loading={exporting} onClick={exportCsv}>Export CSV</Button>}
      />
      <FilterBar>
        <SearchInput onSearch={set("search")} placeholder="Donor, email, payment ID" />
        <Select value={filters.status} onChange={(e) => set("status")(e.target.value)} className="sm:w-44">
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
        </Select>
        <Select value={filters.frequency} onChange={(e) => set("frequency")(e.target.value)} className="sm:w-36">
          <option value="">One-time + monthly</option>
          <option value="one_time">One-time</option>
          <option value="monthly">Monthly</option>
        </Select>
        <Select value={filters.campaign__slug} onChange={(e) => set("campaign__slug")(e.target.value)} className="sm:w-48">
          <option value="">All campaigns</option>
          {campaigns.data?.results.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </Select>
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="From date" value={filters.from_date} onChange={(e) => set("from_date")(e.target.value)} className="sm:w-40" />
          <span className="text-muted">–</span>
          <Input type="date" aria-label="To date" value={filters.to_date} onChange={(e) => set("to_date")(e.target.value)} className="sm:w-40" />
        </div>
      </FilterBar>

      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(d) => d.id}
        onRowClick={(d) => setOpenId(d.id)}
        empty="No donations match these filters."
        columns={[
          { header: "Donor", cell: (d) => <div><p>{d.donor_name}</p><p className="text-xs text-muted">{d.donor_email}</p></div> },
          { header: "Campaign", cell: (d) => d.campaign_name },
          { header: "Amount", cell: (d) => <span className="tabular-nums">{formatINR(d.amount_inr)}{d.refunded_inr > 0 && <span className="block text-xs text-danger">−{formatINR(d.refunded_inr)} refunded</span>}</span> },
          { header: "Type", cell: (d) => (d.frequency === "monthly" ? <Badge tone="blue">Monthly</Badge> : "One-time") },
          { header: "Status", cell: (d) => <StatusBadge status={d.status} /> },
          { header: "Receipt", cell: (d) => d.receipt_number ?? "—" },
          { header: "Date", cell: (d) => formatDate(d.paid_at ?? d.created_at) },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />

      {openId && <DonationModal id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

function DonationModal({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useQuery({ queryKey: ["donation", id], queryFn: () => donationsApi.get(id) });
  const [refunding, setRefunding] = useState(false);
  const d = detail.data;

  return (
    <Modal open onClose={onClose} title="Donation" wide>
      {!d ? (
        <Spinner />
      ) : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="text-3xl font-semibold tabular-nums text-ink">{formatINR(d.amount_inr)}</p>
              {d.refunded_inr > 0 && <p className="text-danger">{formatINR(d.refunded_inr)} refunded</p>}
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={d.status} />
              {d.frequency === "monthly" && <Badge tone="blue">Monthly</Badge>}
            </div>
          </div>

          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Item label="Donor" value={d.donor.full_name} />
            <Item label="Email" value={d.donor.email} />
            <Item label="Phone" value={d.donor.phone || "—"} />
            <Item label="PAN" value={d.donor.pan_number || "—"} />
            <Item label="Campaign" value={d.campaign_name} />
            <Item label="Paid at" value={formatDateTime(d.paid_at)} />
            <Item label="Razorpay order" value={d.razorpay_order_id ?? "—"} mono />
            <Item label="Razorpay payment" value={d.razorpay_payment_id ?? "—"} mono />
            {d.razorpay_subscription_id && <Item label="Subscription" value={d.razorpay_subscription_id} mono />}
            <Item label="Created" value={formatDateTime(d.created_at)} />
          </dl>

          <ReceiptPanel donation={d} />

          {(d.status === "paid" || d.status === "partially_refunded") && (
            <div className="flex justify-end border-t border-line pt-4">
              <Button variant="danger" icon={<RotateCcw className="size-4" />} onClick={() => setRefunding(true)}>Refund…</Button>
            </div>
          )}
          {refunding && <RefundDialog donation={d} onClose={() => setRefunding(false)} />}
        </div>
      )}
    </Modal>
  );
}

function Item({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={mono ? "break-all font-mono text-xs text-ink" : "text-ink"}>{value}</dd>
    </div>
  );
}

function ReceiptPanel({ donation }: { donation: DonationDetail }) {
  const r = donation.receipt;
  const invalidate = [["donation", donation.id], ["donations"]];
  const resend = useAction(() => receiptsApi.resend(r!.id), { invalidate, success: (res) => res.message || "Receipt email queued." });
  const regenerate = useAction(() => receiptsApi.regenerate(r!.id), { invalidate, success: (res) => res.message || "Receipt regenerated." });
  const [downloading, setDownloading] = useState(false);

  if (!r) {
    return <p className="rounded-lg bg-subtle p-4 text-muted">No 80G receipt yet. Receipts are created once a payment is captured.</p>;
  }
  return (
    <div className="rounded-lg border border-line p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-ink">80G receipt {r.receipt_number}</p>
          <p className="text-xs text-muted">
            {r.email_sent_at ? `Emailed to ${r.sent_to_email} on ${formatDateTime(r.email_sent_at)}` : "Not emailed yet"}
          </p>
        </div>
        <StatusBadge status={r.status} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!r.pdf_ready}
          loading={downloading}
          icon={<FileDown className="size-4" />}
          onClick={async () => {
            setDownloading(true);
            await receiptsApi.download(r.id, r.receipt_number).catch((err) => toast.error(errorMessage(err)));
            setDownloading(false);
          }}
        >
          Download PDF
        </Button>
        <Button size="sm" variant="secondary" loading={resend.isPending} icon={<Send className="size-4" />} onClick={() => resend.mutate()}>Resend email</Button>
        <Button size="sm" variant="ghost" loading={regenerate.isPending} icon={<RefreshCw className="size-4" />} onClick={() => regenerate.mutate()}>Regenerate</Button>
      </div>
    </div>
  );
}

function RefundDialog({ donation, onClose }: { donation: DonationDetail; onClose: () => void }) {
  const remaining = donation.amount_inr - donation.refunded_inr;
  const [amount, setAmount] = useState(String(remaining));
  const [reason, setReason] = useState("");
  const value = Number(amount);
  const valid = value >= 1 && value <= remaining;
  const refund = useAction(
    () => donationsApi.refund(donation.id, { amount_inr: value < remaining ? value : undefined, reason }),
    { invalidate: [["donation", donation.id], ["donations"], ["dashboard"]], success: "Refund sent to Razorpay." },
  );

  return (
    <ConfirmDialog
      open
      title="Refund donation"
      confirmLabel={valid ? `Refund ${formatINR(value)}` : "Refund"}
      typeToConfirm="REFUND"
      loading={refund.isPending}
      onClose={onClose}
      onConfirm={() => valid && refund.mutate(undefined, { onSuccess: onClose })}
      message={
        <div className="space-y-4">
          <p>The money goes back to {donation.donor.full_name}&apos;s original payment method through Razorpay. This can&apos;t be reversed.</p>
          <Field label="Amount (₹)" hint={`Up to ${formatINR(remaining)}.`}>
            <Input type="number" min={1} max={remaining} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Reason (optional)">
            <Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      }
    />
  );
}
