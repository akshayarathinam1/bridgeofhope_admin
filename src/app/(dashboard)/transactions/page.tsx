"use client";

import Link from "next/link";
import { keepPreviousData, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ArrowLeftRight, CheckCircle2, CreditCard, Download, IndianRupee, Info, Landmark, RotateCcw, ScanSearch, ShieldCheck, Smartphone, Wallet, X, XCircle, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList, DetailSection, DonorCell } from "@/components/shared/detail";
import { DateRange, SearchInput } from "@/components/shared/filters";
import { FormField } from "@/components/shared/form-field";
import { DetailSheet } from "@/components/shared/overlays";
import { ErrorState, Eyebrow, LoadingState, PageHeader, StatCard } from "@/components/shared/page";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { reportsApi, transactionsApi } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { METHOD_LABEL, RANGE_LABEL, formatDate, formatDateTime, formatINR, formatINRCompact, formatNumber, isoDate, presetRange } from "@/lib/format";
import { leaveUnsaved, useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { fieldErrors, showError, useAction, useMediaQuery, useOpenParam } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { PaymentMethod, Report, Transaction, TransactionDetail } from "@/types/api";

const STATUS_TABS = [
  { value: "", label: "All transactions" },
  { value: "success", label: "Successful" },
  { value: "failed", label: "Failed" },
  { value: "pending", label: "Pending" },
  { value: "refunded", label: "Refunded" },
];

const METHOD_ICON: Record<PaymentMethod, LucideIcon> = { upi: Smartphone, card: CreditCard, netbanking: Landmark, wallet: Wallet };

const canRefund = (t: Pick<Transaction, "status" | "has_pending_refund">) =>
  (t.status === "success" || t.status === "partially_refunded") && !t.has_pending_refund;

export default function TransactionsPage() {
  const { can } = useSession();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [custom, setCustom] = useState(() => presetRange("30d"));
  const [search, setSearch] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [openId, setOpenId] = useOpenParam();
  const [refunding, setRefunding] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  // On wide screens the open transaction sits beside the table; narrower ones get the overlay.
  const wide = useMediaQuery("(min-width: 1280px)");
  const docked = !!openId && wide;

  const range = periodRange(period, custom);
  const query = { page, status, search, from_date: range.from, to_date: range.to };
  const list = useQuery({ queryKey: ["transactions", query], queryFn: () => transactionsApi.list(query), placeholderData: keepPreviousData });
  // One count per status tab, within the current search and period.
  const counts = useQueries({
    queries: STATUS_TABS.map((tab) => {
      const q = { page: 1, status: tab.value, search, from_date: range.from, to_date: range.to };
      return { queryKey: ["transactions", q], queryFn: () => transactionsApi.list(q) };
    }),
  });

  const onSearch = useCallback((q: string) => {
    setSearch(q);
    setPage(1);
  }, []);
  const filtered = !!(status || search || period !== "all");
  const reset = () => {
    setStatus("");
    setSearch("");
    setPeriod("all");
    setPage(1);
    setResetKey((k) => k + 1);
  };
  const count = list.data?.count ?? 0;
  const squeeze = docked ? "hidden 2xl:table-cell" : undefined;

  async function downloadSummary() {
    const r = reportRange(range);
    setExporting(true);
    try {
      await reportsApi.export("transactions", "csv", r.from, r.to);
    } catch (err) {
      showError(err);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Payment gateway · Razorpay"
        title="Transactions & Refunds"
        description="Every payment attempt made through Razorpay, what it brought in, and every refund sent back."
        actions={
          can("reports.view") && (
            <Button variant="outline" onClick={downloadSummary} disabled={exporting}>{exporting ? <Spinner /> : <Download />}
              Download summary (CSV)
            </Button>
          )
        }
      />

      {can("reports.view") ? <MoneyStats range={range} period={period} /> : <CountStats counts={counts.map((c) => c.data?.count)} />}

      <Card className="mt-6">
        <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex-1 sm:[&>div]:w-full">
            <SearchInput key={resetKey} onSearch={onSearch} label="Search transactions" placeholder="Search by transaction ID, payment ID or donor" />
          </div>
          <NativeSelect aria-label="Period" value={period} onChange={(e) => { setPeriod(e.target.value as Period); setPage(1); }} className="lg:w-48">
            <NativeSelectOption value="all">All time</NativeSelectOption>
            {(["month", "30d", "6m", "fy"] as const).map((p) => <NativeSelectOption key={p} value={p}>{RANGE_LABEL[p]}</NativeSelectOption>)}
            <NativeSelectOption value="custom">Custom dates</NativeSelectOption>
          </NativeSelect>
          {period === "custom" && <DateRange from={custom.from} to={custom.to} onChange={(from, to) => { setCustom({ from, to }); setPage(1); }} />}
        </div>
        <div className="flex flex-col gap-3 border-t border-line px-5 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <TabsList aria-label="Payment status">
              {STATUS_TABS.map((tab, i) => (
                <TabsTrigger key={tab.value} value={tab.value}>
                  {tab.label}
                  {counts[i].data && <span className="tabular-nums opacity-70">({formatNumber(counts[i].data.count)})</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-3">
            {filtered && (
              <Button variant="ghost" size="sm" onClick={reset} className="text-muted-foreground">
                <RotateCcw className="size-3.5" aria-hidden /> Reset
              </Button>
            )}
            <span className="inline-flex items-center gap-2 rounded-full bg-navy px-3 py-1.5 text-xs font-medium text-white" aria-live="polite">
              <span className="size-1.5 rounded-full bg-orange" aria-hidden />
              {list.data ? `${formatNumber(count)} transaction${count === 1 ? "" : "s"}` : "Loading…"}
            </span>
          </div>
        </div>
      </Card>

      <div className={cn("mt-6 grid items-start gap-6", docked && "grid-cols-[minmax(0,1fr)_400px]")}>
        <Card>
          <DataTable
            rows={list.data?.results}
            loading={list.isLoading}
            error={list.error}
            onRetry={() => list.refetch()}
            rowKey={(t) => t.id}
            onRowClick={(t) => setOpenId(t.id)}
            rowLabel={(t) => `Open transaction ${t.id}`}
            selectedKey={openId}
            rowClassName={(t) => (t.has_pending_refund ? "bg-orange-soft/30" : undefined)}
            empty={
              filtered
                ? { title: "No transactions match these filters", description: "Try another status or a wider date range.", action: <Button variant="outline" onClick={reset}>Reset filters</Button> }
                : { title: "No transactions yet", description: "Every payment attempt made through Razorpay will be listed here." }
            }
            columns={[
              {
                header: "Transaction",
                primary: true,
                cell: (t) => (
                  <span className="leading-tight">
                    <span className="block font-mono text-[13px] font-semibold tracking-tight">{t.id}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{t.razorpay_payment_id ?? "No payment ID"}</span>
                  </span>
                ),
              },
              {
                header: "Date",
                className: squeeze,
                cell: (t) => (
                  <span className="leading-tight">
                    <span className="block whitespace-nowrap">{formatDate(t.paid_at ?? t.created_at)}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(t.paid_at ?? t.created_at, "h:mm a")}</span>
                  </span>
                ),
              },
              {
                header: "Donor",
                cell: (t) => (
                  <span className="block">
                    <DonorCell name={t.donor_name} anonymous={t.is_anonymous} />
                    {t.donor_email && !t.is_anonymous && <span className={cn("ml-11 text-xs text-muted-foreground", docked ? "hidden" : "hidden xl:block")}>{t.donor_email}</span>}
                  </span>
                ),
              },
              { header: "Method", className: squeeze, cell: (t) => <MethodChip method={t.method} /> },
              { header: "Amount", align: "right", primary: true, cell: (t) => <AmountCell t={t} /> },
              {
                header: "Status",
                cell: (t) => (
                  <span className="inline-flex flex-col items-start gap-1" title={t.status === "failed" ? t.failure_reason : undefined}>
                    <StatusBadge status={t.status} />
                    {t.has_pending_refund && <ToneBadge tone="pending">Refund pending</ToneBadge>}
                  </span>
                ),
              },
              {
                header: "",
                hideOnMobile: true,
                className: docked ? "hidden" : undefined,
                cell: (t) =>
                  can("transactions.refund") && canRefund(t) ? (
                    <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setRefunding(t.id); }}><RotateCcw className="size-3.5 text-orange" />
                      Refund
                    </Button>
                  ) : (
                    <span className="text-[13px] font-medium text-orange">View</span>
                  ),
              },
            ]}
          />
          <Pagination page={page} count={count} onChange={setPage} />
        </Card>

        {docked && <TransactionInspector id={openId} docked onClose={() => setOpenId(null)} onRefund={() => setRefunding(openId)} />}
      </div>

      {can("reports.view") && <GatewayCards range={range} period={period} />}

      {openId && !docked && <TransactionInspector id={openId} onClose={() => setOpenId(null)} onRefund={() => setRefunding(openId)} />}
      {refunding && <RefundDialog id={refunding} onClose={() => setRefunding(null)} />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Period and summary figures
// ---------------------------------------------------------------------------

type Period = "all" | "month" | "30d" | "6m" | "fy" | "custom";

/** Reports need explicit dates; "all time" asks for everything since this date. */
const EARLIEST = "2000-01-01";

function periodRange(period: Period, custom: { from: string; to: string }) {
  if (period === "all") return { from: "", to: "" };
  if (period === "custom") return custom;
  return presetRange(period);
}

const reportRange = (r: { from: string; to: string }) => ({ from: r.from || EARLIEST, to: r.to || isoDate(new Date()) });

const PERIOD_CAPTION: Record<Period, string> = {
  all: "All time",
  month: "This month",
  "30d": "Last 30 days",
  "6m": "Last 6 months",
  fy: "This financial year",
  custom: "Chosen dates",
};

/** Amount and count per outcome, read from the transactions report's per-status rows. */
function outcomes(report: Report | undefined) {
  return (report?.rows ?? []).map((row) => {
    const label = String(row.status);
    const key = label.toLowerCase();
    const tone: Tone = key.includes("fail") ? "failed" : key.includes("pend") ? "pending" : key.includes("refund") ? "refund" : "success";
    return { label, tone, count: Number(row.count) || 0, amount: Number(row.amount_inr) || 0 };
  });
}

type Tone = "success" | "refund" | "failed" | "pending";
const TONE_BAR: Record<Tone, string> = { success: "bg-navy", refund: "bg-orange", failed: "bg-danger", pending: "bg-grey" };

function useSummaryReports(range: { from: string; to: string }) {
  const r = reportRange(range);
  const txns = useQuery({ queryKey: ["report", { type: "transactions", ...r }], queryFn: () => reportsApi.get("transactions", r.from, r.to) });
  const refunds = useQuery({ queryKey: ["report", { type: "refunds", ...r }], queryFn: () => reportsApi.get("refunds", r.from, r.to) });
  return { txns, refunds };
}

/** Money in, money back, and outcomes for the chosen period (needs reports.view). */
function MoneyStats({ range, period }: { range: { from: string; to: string }; period: Period }) {
  const { txns, refunds } = useSummaryReports(range);
  if (txns.error || refunds.error) return null;
  const rows = outcomes(txns.data);
  // Money that reached the foundation: everything captured, including what was later refunded.
  const gross = rows.filter((r) => r.tone === "success" || r.tone === "refund").reduce((s, r) => s + r.amount, 0);
  const numbers = txns.data?.summary.filter((s) => s.kind === "number") ?? [];
  const rate = txns.data?.summary.find((s) => s.kind === "percent")?.value;
  const [processed, waiting] = (refunds.data?.summary.filter((s) => s.kind === "inr") ?? []).map((s) => s.value);
  const loading = !txns.data || !refunds.data;
  const caption = PERIOD_CAPTION[period];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Gross volume"
        icon={<IndianRupee className="size-[18px]" />}
        loading={loading}
        value={formatINR(gross)}
        sub={caption}
        footer={["Success rate", rate !== undefined ? `${rate}%` : "—"]}
      />
      <StatCard
        label="Net received"
        icon={<Landmark className="size-[18px]" />}
        loading={loading}
        value={formatINR(gross - (processed ?? 0))}
        sub="After processed refunds"
        footer={["Refunded", formatINR(processed ?? 0)]}
      />
      <StatCard
        label="Transactions"
        icon={<ArrowLeftRight className="size-[18px]" />}
        loading={loading}
        value={numbers[0] && formatNumber(numbers[0].value)}
        sub={caption}
        footer={[`${numbers[1] ? formatNumber(numbers[1].value) : 0} successful`, <span key="failed" className="text-danger">{numbers[2] ? formatNumber(numbers[2].value) : 0} failed</span>]}
      />
      <StatCard
        label="Refunds"
        icon={<RotateCcw className="size-[18px]" />}
        accent
        loading={loading}
        value={formatINR(processed ?? 0)}
        sub={`${formatNumber(refunds.data?.rows.length ?? 0)} requested · ${caption.toLowerCase()}`}
        footer={["Waiting for Razorpay", <span key="waiting" className="text-orange-dark">{formatINR(waiting ?? 0)}</span>]}
      />
    </div>
  );
}

/** Counts only, for roles that can't run reports. Same order as STATUS_TABS. */
function CountStats({ counts }: { counts: (number | undefined)[] }) {
  const [all, success, failed, , refunded] = counts;
  const loading = all === undefined;
  const pct = (n?: number) => (all ? `${(((n ?? 0) / all) * 100).toFixed(1)}%` : "—");
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Payment attempts" icon={<ArrowLeftRight className="size-[18px]" />} loading={loading} value={formatNumber(all ?? 0)} sub="Matching your filters" />
      <StatCard label="Successful" icon={<CheckCircle2 className="size-[18px]" />} loading={loading} value={formatNumber(success ?? 0)} sub={`${pct(success)} of attempts`} />
      <StatCard label="Failed" icon={<XCircle className="size-[18px]" />} accent loading={loading} value={formatNumber(failed ?? 0)} sub={`${pct(failed)} of attempts`} />
      <StatCard label="Refunded" icon={<RotateCcw className="size-[18px]" />} loading={loading} value={formatNumber(refunded ?? 0)} sub="Fully or partly refunded" />
    </div>
  );
}

/** Three cards under the table: outcomes, latest refunds, and how refunds work. */
function GatewayCards({ range, period }: { range: { from: string; to: string }; period: Period }) {
  const { txns, refunds } = useSummaryReports(range);
  const rows = outcomes(txns.data);
  const total = rows.reduce((s, r) => s + r.count, 0);
  const latest = (refunds.data?.rows ?? []).slice(0, 4);

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle>Payment outcomes</CardTitle>
          <CardDescription>{PERIOD_CAPTION[period]}</CardDescription>
          <CardAction><Activity className="size-5 text-grey" aria-hidden /></CardAction>
        </CardHeader>
        <CardContent>
          {txns.error ? (
            <ErrorState error={txns.error} onRetry={() => txns.refetch()} />
          ) : !txns.data ? (
            <div className="space-y-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-7 w-full" />)}</div>
          ) : total === 0 ? (
            <p className="text-[13px] text-muted-foreground">No payment attempts in this period.</p>
          ) : (
            <ul className="space-y-3.5">
              {rows.map((r) => (
                <li key={r.label}>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="text-navy">{r.label}</span>
                    <span className="tabular-nums">
                      <span className="font-semibold text-navy">{formatNumber(r.count)}</span>
                      <span className="ml-1.5 text-xs text-muted-foreground">{((r.count / total) * 100).toFixed(1)}% · {formatINRCompact(r.amount)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-page" aria-hidden>
                    <div className={cn("h-full rounded-full", TONE_BAR[r.tone])} style={{ width: `${(r.count / total) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Latest refunds</CardTitle>
          <CardDescription>{PERIOD_CAPTION[period]}</CardDescription>
          <CardAction><Link href="/reports" className="text-[13px] font-medium text-orange hover:text-orange-dark">Refund report</Link></CardAction>
        </CardHeader>
        <CardContent>
          {refunds.error ? (
            <ErrorState error={refunds.error} onRetry={() => refunds.refetch()} />
          ) : !refunds.data ? (
            <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : latest.length === 0 ? (
            <p className="rounded-control bg-page/70 p-4 text-[13px] text-muted-foreground">No refunds were requested in this period.</p>
          ) : (
            <ul className="space-y-2.5">
              {latest.map((r) => (
                <li key={`${r.transaction}-${r.requested_at}`} className="rounded-control bg-page/70 p-3">
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="truncate font-medium text-navy">{String(r.donor)}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-navy">{formatINR(Number(r.amount_inr))}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span className="truncate font-mono">{String(r.transaction)} · {formatDate(String(r.requested_at))}</span>
                    <span className={cn("shrink-0", String(r.status).startsWith("Waiting") ? "text-orange-dark" : String(r.status) === "Failed" ? "text-danger" : "text-success")}>{String(r.status)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How refunds work</CardTitle>
          <CardAction><ShieldCheck className="size-5 text-orange" aria-hidden /></CardAction>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 rounded-control bg-page/70 p-4 text-[13px] text-navy">
            {[
              "Only Super Admins can refund, and only successful payments.",
              "Every refund records who asked for it, when, and why.",
              "Razorpay returns the money to the donor's original payment method.",
              "Totals change only after Razorpay confirms the refund.",
            ].map((line) => (
              <li key={line} className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function MethodChip({ method }: { method: PaymentMethod | null }) {
  if (!method) return <span className="text-muted-foreground">—</span>;
  const Icon = METHOD_ICON[method];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-page px-2 py-1 text-xs font-medium">
      <Icon className="size-3.5 text-grey" aria-hidden /> {METHOD_LABEL[method]}
    </span>
  );
}

function AmountCell({ t }: { t: Transaction }) {
  const full = t.refunded_inr > 0 && t.refunded_inr >= t.amount_inr;
  return (
    <span className="leading-tight">
      <span className={cn("block font-semibold", full && "text-muted-foreground line-through", t.status === "failed" && "text-muted-foreground")}>{formatINR(t.amount_inr)}</span>
      {t.refunded_inr > 0 && !full && <span className="text-[11px] font-medium text-danger">{formatINR(t.refunded_inr)} refunded</span>}
    </span>
  );
}

/**
 * The open transaction: docked beside the table on wide screens, a slide-in panel otherwise.
 * Polls while a refund waits for Razorpay, then refreshes the lists once it settles.
 */
function TransactionInspector({ id, docked, onClose, onRefund }: { id: string; docked?: boolean; onClose: () => void; onRefund: () => void }) {
  const { can } = useSession();
  const qc = useQueryClient();
  const detail = useQuery({
    queryKey: ["transaction", id],
    queryFn: () => transactionsApi.get(id),
    refetchInterval: (q) => (q.state.data?.has_pending_refund ? 4000 : false),
  });
  const t = detail.data;
  const wasPending = useRef(false);
  useEffect(() => {
    if (!t) return;
    if (wasPending.current && !t.has_pending_refund) {
      for (const key of ["transactions", "donations", "dashboard", "notifications"]) qc.invalidateQueries({ queryKey: [key] });
    }
    wasPending.current = t.has_pending_refund;
  }, [t, qc]);

  const refundButton =
    t && can("transactions.refund") && canRefund(t) && t.refundable_inr > 0 ? (
      <Button onClick={onRefund} className={docked ? "w-full" : undefined}>
        <RotateCcw />
        Refund up to {formatINR(t.refundable_inr)}
      </Button>
    ) : undefined;

  const body = detail.error ? <ErrorState error={detail.error} onRetry={() => detail.refetch()} /> : !t ? <LoadingState /> : <TransactionBody t={t} />;

  if (!docked) {
    return (
      <DetailSheet open onClose={onClose} title={`Transaction ${id}`} subtitle={t && formatDateTime(t.paid_at ?? t.created_at)} footer={refundButton}>
        {body}
      </DetailSheet>
    );
  }

  return (
    <section aria-label={`Transaction ${id}`} className="flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-panel bg-surface shadow-card xl:sticky xl:top-20">
      <div className="flex items-start gap-3 bg-navy px-5 py-4 text-white">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control bg-orange/15 text-orange" aria-hidden>
          <ScanSearch className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Transaction inspector</h2>
          <p className="mt-0.5 truncate font-mono text-xs text-white/60">{id}{t?.razorpay_payment_id && ` · ${t.razorpay_payment_id}`}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close details" onClick={onClose} className="-mr-2 -mt-1 text-white/70 hover:bg-white/10 hover:text-white"><X /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-5">{body}</div>
      {refundButton && <div className="border-t border-line bg-page/50 p-4">{refundButton}</div>}
    </section>
  );
}

function TransactionBody({ t }: { t: TransactionDetail }) {
  const pending = t.refunds.find((r) => r.status === "pending");
  return (
    <div className="space-y-6">
      <div className="rounded-control border border-line p-4">
        <div className="flex items-center gap-2">
          <Eyebrow className="text-muted-foreground">Amount</Eyebrow>
          <StatusBadge status={t.status} />
        </div>
        <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-navy">{formatINR(t.amount_inr)}</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {t.paid_at ? `Paid ${formatDateTime(t.paid_at)}` : `Started ${formatDateTime(t.created_at)}`}
          {t.refunded_inr > 0 && <span className="text-danger"> · {formatINR(t.refunded_inr)} refunded</span>}
        </p>
        {t.method && (
          <div className="mt-3 border-t border-line pt-3">
            <MethodChip method={t.method} />
          </div>
        )}
      </div>

      {pending && (
        <p role="status" className="flex gap-2 rounded-control bg-pending-soft px-3 py-2.5 text-[13px] text-pending">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            A refund of {formatINR(pending.amount_inr)} was requested {formatDateTime(pending.requested_at)} and is waiting for Razorpay to confirm it. The payment shows as refunded only after that.
          </span>
        </p>
      )}
      {t.status === "failed" && t.failure_reason && (
        <p className="flex gap-2 rounded-control bg-danger-soft px-3 py-2.5 text-[13px] text-danger">
          <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Failed: {t.failure_reason}</span>
        </p>
      )}

      <DetailSection title="Gateway record">
        <DetailList
          items={[
            { label: "Transaction ID", value: <span className="font-mono text-[13px]">{t.id}</span> },
            { label: "Gateway status", value: <span className="capitalize">{t.gateway_status}</span> },
            { label: "Razorpay order ID", value: <span className="break-all font-mono text-[13px]">{t.razorpay_order_id}</span>, wide: true },
            { label: "Razorpay payment ID", value: <span className="break-all font-mono text-[13px]">{t.razorpay_payment_id ?? "Not created"}</span>, wide: true },
          ]}
        />
      </DetailSection>

      <DetailSection
        title="Donation and donor"
        action={<Link href={`/donations?open=${t.donation_id}`} className="text-[13px] font-medium text-orange hover:text-orange-dark">Open donation</Link>}
      >
        <DetailList
          items={[
            { label: "Donor", value: t.donor_name + (t.is_anonymous ? " (anonymous)" : "") },
            { label: "Cause", value: t.campaign_name },
            { label: "Email", value: t.donor_email || "—", wide: true },
          ]}
        />
      </DetailSection>

      <DetailSection title="Refunds">
        {t.refunds.length === 0 ? (
          <p className="rounded-control bg-page/70 p-4 text-[13px] text-muted-foreground">
            {t.refundable_inr > 0 ? `No refunds yet. Up to ${formatINR(t.refundable_inr)} can be refunded.` : "No refunds."}
          </p>
        ) : (
          <ol className="space-y-3">
            {t.refunds.map((r) => (
              <li key={r.id} className="rounded-control border-l-[3px] border-orange bg-page/70 p-3.5 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold tabular-nums text-navy">{formatINR(r.amount_inr)}</span>
                  {r.status === "pending" ? <ToneBadge tone="pending">Waiting for Razorpay</ToneBadge> : <StatusBadge status={r.status} />}
                </div>
                <p className="mt-1 text-navy">{r.reason}</p>
                <p className="mt-1 text-muted-foreground">
                  {r.requested_by}, {formatDateTime(r.requested_at)}
                  {r.processed_at && ` · confirmed ${formatDateTime(r.processed_at)}`}
                </p>
                {r.razorpay_refund_id && <p className="font-mono text-[11px] text-muted-foreground">{r.razorpay_refund_id}</p>}
              </li>
            ))}
          </ol>
        )}
      </DetailSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Refund
// ---------------------------------------------------------------------------

const REASONS = ["Duplicate payment", "Donor asked for a refund", "Wrong amount charged"];

function RefundDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useQuery({ queryKey: ["transaction", id], queryFn: () => transactionsApi.get(id) });
  const t = detail.data;
  return (
    // Closing asks first when the refund form inside holds an amount or a reason.
    <Dialog open onOpenChange={(o) => !o && leaveUnsaved(onClose)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund payment</DialogTitle>
          <DialogDescription className="sr-only">Refund all or part of this payment to the donor.</DialogDescription>
        </DialogHeader>
        {detail.error ? (
          <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
        ) : !t ? (
          <LoadingState />
        ) : !canRefund(t) || t.refundable_inr <= 0 ? (
          <NotRefundable t={t} onClose={onClose} />
        ) : (
          <RefundForm t={t} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function NotRefundable({ t, onClose }: { t: TransactionDetail; onClose: () => void }) {
  return (
    <div className="space-y-4 text-sm text-navy">
      <p>{t.has_pending_refund ? "A refund for this payment is already waiting for Razorpay. Wait for it to finish before starting another." : "This payment can't be refunded."}</p>
      <div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>
    </div>
  );
}

/** One screen: who and how much, full or partial, a reason, and an explicit confirmation. */
function RefundForm({ t, onClose }: { t: TransactionDetail; onClose: () => void }) {
  const [kind, setKind] = useState<"full" | "partial">("full");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useUnsavedChanges(kind === "partial" || !!amount || !!reason.trim() || confirmed);
  const value = kind === "full" ? t.refundable_inr : Number(amount);
  const refund = useAction(() => transactionsApi.refund(t.id, { amount_inr: value, reason: reason.trim() }), {
    invalidate: [["transaction", t.id], ["transactions"], ["donations"]],
    success: (r) => r.message,
  });

  function submit() {
    const next: Record<string, string> = {};
    if (!value || value <= 0) next.amount_inr = "Enter an amount.";
    else if (value > t.refundable_inr) next.amount_inr = `You can refund up to ${formatINR(t.refundable_inr)}.`;
    if (!reason.trim()) next.reason = "Give a reason for the refund.";
    setErrors(next);
    if (Object.keys(next).length) return;
    refund.mutate(undefined, { onSuccess: onClose, onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-5"
      noValidate
    >
      <div className="flex items-start justify-between gap-4 rounded-control border border-line bg-page/50 p-4">
        <div className="min-w-0">
          <Eyebrow className="text-muted-foreground">Donor</Eyebrow>
          <p className="mt-0.5 font-semibold text-navy">{t.donor_name}</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {t.campaign_name} · <span className="font-mono">{t.id}</span>
            {t.method && ` · ${METHOD_LABEL[t.method]}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Eyebrow className="text-muted-foreground">Refundable</Eyebrow>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-navy">{formatINR(t.refundable_inr)}</p>
          <p className="text-xs text-muted-foreground">of {formatINR(t.amount_inr)} paid</p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-navy">Refund type</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["full", "partial"] as const).map((k) => (
            <label
              key={k}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-control border px-3 py-2.5 text-sm transition-colors",
                kind === k ? "border-orange bg-orange-soft/50 font-medium text-navy ring-1 ring-orange" : "border-line text-muted-foreground hover:bg-page",
              )}
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="accent-orange" />
              {k === "full" ? `Full refund (${formatINR(t.refundable_inr)})` : "Partial refund"}
            </label>
          ))}
        </div>
      </fieldset>

      {kind === "partial" && (
        <FormField label="Refund amount (₹)" required error={errors.amount_inr} hint={`Up to ${formatINR(t.refundable_inr)}.`}>
          <Input type="number" inputMode="decimal" min={1} max={t.refundable_inr} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </FormField>
      )}
      {kind === "full" && errors.amount_inr && <p className="text-xs text-danger">{errors.amount_inr}</p>}

      <FormField label="Reason" required error={errors.reason} hint="Saved with the refund and shown in the refund report.">
        <Textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: donor was charged twice" />
      </FormField>
      <div className="-mt-3 flex flex-wrap gap-1.5">
        {REASONS.map((r) => (
          <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-navy/30 hover:text-navy">
            {r}
          </button>
        ))}
      </div>

      <p className="flex gap-2.5 rounded-control border border-orange/25 bg-orange-soft/60 p-3.5 text-[13px] leading-relaxed text-navy">
        <Info className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
        <span>
          Razorpay sends the money back to the donor&apos;s original payment method, usually confirming within a few minutes. Until then the payment stays
          &ldquo;Successful&rdquo; with a pending refund. A refund can&apos;t be cancelled once requested.
        </span>
      </p>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-control border border-line p-3.5 text-[13px] text-navy">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-orange" />
        <span>I&apos;ve checked this payment and want to refund {value > 0 ? <strong className="tabular-nums">{formatINR(value)}</strong> : "it"} to {t.donor_name}.</span>
      </label>

      <DialogFooter>
        <Button variant="outline" onClick={() => leaveUnsaved(onClose)} disabled={refund.isPending}>Cancel</Button>
        <Button type="submit" disabled={refund.isPending || !confirmed}>{refund.isPending ? <Spinner /> : <RotateCcw />}
          {value > 0 ? `Refund ${formatINR(value)}` : "Refund"}
        </Button>
      </DialogFooter>
    </form>
  );
}
