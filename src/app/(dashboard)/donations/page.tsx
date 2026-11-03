"use client";

import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarDays, Download, FileDown, HandHeart, HeartHandshake, Repeat, RotateCcw, Send, ShieldCheck, UsersRound, X } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList, DetailSection, DonorCell } from "@/components/shared/detail";
import { DateRange, FilterBar, SearchInput } from "@/components/shared/filters";
import { DetailSheet } from "@/components/shared/overlays";
import { ErrorState, Eyebrow, LoadingState, PageHeader, StatCard } from "@/components/shared/page";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { donationsApi, fetchDashboard, receiptsApi } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { CAUSES } from "@/lib/causes";
import { METHOD_LABEL, formatDate, formatDateTime, formatINR, formatNumber, shortId } from "@/lib/format";
import { errorMessage, useAction, useMediaQuery, useOpenParam } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { DonationDetail as Donation, DonationStatus } from "@/types/api";

const STATUSES: [DonationStatus, string][] = [["paid", "Paid"], ["created", "Pending"], ["failed", "Failed"], ["refunded", "Refunded"], ["partially_refunded", "Part refunded"]];
const NO_FILTERS = { search: "", from_date: "", to_date: "", frequency: "", campaign__slug: "", status: "" };

export default function DonationsPage() {
  const { can } = useSession();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(NO_FILTERS);
  // Bumped on reset so the search box remounts empty.
  const [resetKey, setResetKey] = useState(0);
  const [openId, setOpenId] = useOpenParam();
  const [exporting, setExporting] = useState(false);
  // On wide screens the open donation sits beside the table; narrower ones get the overlay.
  const wide = useMediaQuery("(min-width: 1280px)");
  const docked = !!openId && wide;

  const query = { ...filters, page };
  const list = useQuery({ queryKey: ["donations", query], queryFn: () => donationsApi.list(query), placeholderData: keepPreviousData });

  const update = useCallback((values: Partial<typeof NO_FILTERS>) => {
    setFilters((f) => ({ ...f, ...values }));
    setPage(1);
  }, []);
  const onSearch = useCallback((search: string) => update({ search }), [update]);
  const filtered = Object.values(filters).some(Boolean);
  const reset = () => {
    setFilters(NO_FILTERS);
    setPage(1);
    setResetKey((k) => k + 1);
  };
  const count = list.data?.count ?? 0;
  // Columns that give way while the detail panel is docked, until the screen is very wide.
  const squeeze = docked ? "hidden 2xl:table-cell" : undefined;

  async function exportCsv() {
    setExporting(true);
    try {
      await donationsApi.exportCsv(filters);
      toast.success("Donations exported.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Stewardship ledger · 80G receipts"
        title="Donations Management"
        description="Track, inspect and verify every contribution made through the Bridge of Hope website."
        actions={can("donations.manage") && <Button variant="outline" onClick={exportCsv} disabled={exporting}>{exporting ? <Spinner /> : <Download />} Export CSV</Button>}
      />
      <DonationStats />

      <Card className="mt-6">
        <FilterBar>
          <SearchInput key={resetKey} onSearch={onSearch} label="Search donations" placeholder="Search by donor name, email or donation ID" />
          <NativeSelect aria-label="Cause" value={filters.campaign__slug} onChange={(e) => update({ campaign__slug: e.target.value })} className="sm:w-48">
            <NativeSelectOption value="">All causes</NativeSelectOption>
            {CAUSES.map((c) => <NativeSelectOption key={c.slug} value={c.slug}>{c.name}</NativeSelectOption>)}
          </NativeSelect>
          <NativeSelect aria-label="Donation type" value={filters.frequency} onChange={(e) => update({ frequency: e.target.value })} className="sm:w-36">
            <NativeSelectOption value="">All types</NativeSelectOption>
            <NativeSelectOption value="one_time">One-time</NativeSelectOption>
            <NativeSelectOption value="monthly">Monthly</NativeSelectOption>
          </NativeSelect>
          <NativeSelect aria-label="Payment status" value={filters.status} onChange={(e) => update({ status: e.target.value })} className="sm:w-40">
            <NativeSelectOption value="">All statuses</NativeSelectOption>
            {STATUSES.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
          <DateRange from={filters.from_date} to={filters.to_date} onChange={(from_date, to_date) => update({ from_date, to_date })} />
        </FilterBar>
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-navy px-3 py-1.5 text-xs font-medium text-white" aria-live="polite">
            <span className="size-1.5 rounded-full bg-orange" aria-hidden />
            {list.data ? `Showing ${formatNumber(count)} ${filtered ? "matching " : ""}donation${count === 1 ? "" : "s"}` : "Loading donations…"}
          </span>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={reset} className="text-muted-foreground">
              <RotateCcw className="size-3.5" aria-hidden /> Reset filters
            </Button>
          )}
        </div>
      </Card>

      <div className={cn("mt-6 grid items-start gap-6", docked && "grid-cols-[minmax(0,1fr)_400px]")}>
        <Card>
          <DataTable
            rows={list.data?.results}
            loading={list.isLoading}
            error={list.error}
            onRetry={() => list.refetch()}
            rowKey={(d) => d.id}
            onRowClick={(d) => setOpenId(d.id)}
            rowLabel={(d) => `Open donation ${shortId(d.id)}`}
            selectedKey={openId}
            empty={
              filtered
                ? { title: "No donations match these filters", action: <Button variant="outline" onClick={reset}>Clear filters</Button> }
                : { title: "No donations yet", description: "Donations made on the website will appear here as soon as they're paid." }
            }
            columns={[
              { header: "Donation ID", cell: (d) => <span className="font-mono text-[13px] font-semibold tracking-tight">#{shortId(d.id)}</span> },
              {
                header: "Donor details",
                primary: true,
                cell: (d) => (
                  <span className="block">
                    <DonorCell name={d.donor_name} anonymous={d.is_anonymous} />
                    {d.donor_email && <span className={cn("ml-11 text-xs text-muted-foreground", docked ? "hidden" : "hidden xl:block")}>{d.donor_email}</span>}
                  </span>
                ),
              },
              {
                header: "Amount & type",
                align: "right",
                primary: true,
                cell: (d) => (
                  <span className="leading-tight">
                    <span className="block font-semibold">{formatINR(d.amount_inr)}</span>
                    <span className={d.frequency === "monthly" ? "text-[10.5px] font-semibold uppercase tracking-wide text-orange" : "text-[10.5px] uppercase tracking-wide text-muted-foreground"}>
                      {d.frequency === "monthly" ? "Monthly" : "One-time"}
                    </span>
                  </span>
                ),
              },
              { header: "Cause", className: squeeze, cell: (d) => <span className="rounded-md bg-page px-2 py-1 text-xs font-medium">{d.campaign_name}</span> },
              { header: "Date", className: squeeze, cell: (d) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(d.created_at)}</span> },
              { header: "Status", cell: (d) => <StatusBadge status={d.status} /> },
              { header: "", hideOnMobile: true, className: docked ? "hidden" : undefined, cell: () => <span className="text-[13px] font-medium text-orange">View</span> },
            ]}
          />
          <Pagination page={page} count={count} onChange={setPage} />
        </Card>

        {docked && <ContributionAudit id={openId} onClose={() => setOpenId(null)} />}
      </div>

      {openId && !docked && <DonationOverlay id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

/** Headline figures from the dashboard summary, so this page opens with the totals. */
function DonationStats() {
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard });
  const k = dashboard.data?.kpis;
  if (dashboard.error) return null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Total contributions" icon={<HandHeart className="size-[18px]" />} loading={!k} value={k && formatINR(k.donations_inr.value)} sub="All time" />
      <StatCard label="This month" icon={<CalendarDays className="size-[18px]" />} loading={!k} value={k && formatINR(k.donations_inr.this_month)} sub={k && `So far · ${formatINR(k.donations_inr.last_month)} last month`} />
      <StatCard label="Donors" icon={<UsersRound className="size-[18px]" />} loading={!k} value={k && formatNumber(k.donors.value)} sub={k && `${formatNumber(k.donors.this_month)} new this month`} />
      <StatCard label="Monthly donors" icon={<Repeat className="size-[18px]" />} accent loading={!k} value={k && formatNumber(k.active_monthly.value)} sub={k && `${formatNumber(k.active_monthly.this_month)} started this month`} />
    </div>
  );
}

const useDonation = (id: string) => useQuery({ queryKey: ["donation", id], queryFn: () => donationsApi.get(id) });

/** The open donation, docked beside the table on wide screens. */
function ContributionAudit({ id, onClose }: { id: string; onClose: () => void }) {
  const d = useDonation(id).data;
  return (
    <section aria-label={`Donation #${shortId(id)}`} className="flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-panel bg-surface shadow-card xl:sticky xl:top-20">
      <div className="flex items-start gap-3 bg-navy px-5 py-4 text-white">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-control bg-orange/15 text-orange" aria-hidden>
          <ShieldCheck className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Contribution audit</h2>
          <p className="mt-0.5 truncate font-mono text-xs text-white/60">#{shortId(id)}{d && ` · ${formatDateTime(d.created_at)}`}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close details" onClick={onClose} className="-mr-2 -mt-1 text-white/70 hover:bg-white/10 hover:text-white"><X /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-5"><DonationDetail id={id} /></div>
    </section>
  );
}

/** The open donation as a slide-in panel, for screens too narrow to dock it. */
function DonationOverlay({ id, onClose }: { id: string; onClose: () => void }) {
  const d = useDonation(id).data;
  return (
    <DetailSheet open onClose={onClose} title={`Donation #${shortId(id)}`} subtitle={d && formatDateTime(d.created_at)}>
      <DonationDetail id={id} />
    </DetailSheet>
  );
}

function DonationDetail({ id }: { id: string }) {
  const detail = useDonation(id);
  const d = detail.data;
  if (detail.error) return <ErrorState error={detail.error} onRetry={() => detail.refetch()} />;
  if (!d) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-control bg-page/70 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-orange-soft text-orange" aria-hidden>
            <HeartHandshake className="size-5" />
          </span>
          <div className="min-w-0">
            <Eyebrow className="text-muted-foreground">Cause</Eyebrow>
            <p className="mt-0.5 text-lg font-semibold leading-snug text-navy">{d.campaign_name}</p>
            {d.subscription && <p className="text-[13px] text-muted-foreground">{d.subscription.paid_cycles} monthly payments so far · {d.subscription.status}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-control border border-line p-4">
          <div>
            <div className="flex items-center gap-2">
              <Eyebrow className="text-muted-foreground">Amount</Eyebrow>
              <StatusBadge status={d.status} />
            </div>
            <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-navy">{formatINR(d.amount_inr)}</p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {d.paid_at ? `Paid ${formatDateTime(d.paid_at)}` : "Not paid yet"}
              {d.refunded_inr > 0 && <span className="text-danger"> · {formatINR(d.refunded_inr)} refunded</span>}
            </p>
          </div>
          <div className="rounded-control bg-page px-3 py-2 text-right">
            <Eyebrow className="text-muted-foreground">Frequency</Eyebrow>
            <p className={cn("text-sm font-semibold", d.frequency === "monthly" ? "text-orange" : "text-navy")}>{d.frequency === "monthly" ? "Monthly" : "One-time gift"}</p>
          </div>
        </div>
      </div>

      <DetailSection title="Donor">
        {d.is_anonymous && (
          <p className="mb-3 rounded-control border-l-[3px] border-orange bg-page/70 px-3 py-2 text-[13px] text-muted-foreground">
            This donor asked to stay anonymous. Lists show them as &ldquo;Anonymous donor&rdquo;; their details appear only here, for the 80G receipt.
          </p>
        )}
        <DetailList
          items={[
            { label: "Name", value: d.donor.full_name },
            { label: "Email", value: <a href={`mailto:${d.donor.email}`} className="hover:underline">{d.donor.email}</a> },
            { label: "Phone", value: d.donor.phone || "—" },
            { label: "PAN", value: d.donor.pan_masked || "Not given" },
            { label: "City", value: [d.donor.city, d.donor.state].filter(Boolean).join(", ") || "—" },
          ]}
        />
      </DetailSection>

      <DetailSection title="Donation">
        <DetailList
          items={[
            { label: "Donation ID", value: <span className="break-all">{d.id}</span>, wide: true },
            { label: "Cause", value: d.campaign_name },
            { label: "Type", value: d.subscription ? `Monthly · ${d.subscription.paid_cycles} payments so far (${d.subscription.status})` : "One-time" },
            { label: "Created", value: formatDateTime(d.created_at) },
            { label: "Paid", value: formatDateTime(d.paid_at) },
          ]}
        />
      </DetailSection>

      <DetailSection title="Transaction" action={<Link href={`/transactions?open=${d.transaction.id}`} className="text-[13px] font-medium text-orange hover:text-orange-dark">Open transaction</Link>}>
        <DetailList
          items={[
            { label: "Transaction ID", value: d.transaction.id },
            { label: "Payment status", value: <StatusBadge status={d.transaction.status} /> },
            { label: "Razorpay payment ID", value: d.transaction.razorpay_payment_id ?? "Not paid yet" },
            { label: "Razorpay order ID", value: d.transaction.razorpay_order_id },
            { label: "Method", value: d.transaction.method ? METHOD_LABEL[d.transaction.method] : "—" },
          ]}
        />
      </DetailSection>

      <ReceiptSection donation={d} />
    </div>
  );
}

function ReceiptSection({ donation }: { donation: Donation }) {
  const { can } = useSession();
  const r = donation.receipt;
  // Optional chaining, not `r!`: the React Compiler reads this as a render-time dependency.
  const resend = useAction(() => receiptsApi.resend(r?.id ?? 0), { invalidate: [["donation", donation.id]], success: (res) => res.message });
  const [downloading, setDownloading] = useState(false);

  return (
    <DetailSection title="80G receipt">
      {!r ? (
        <p className="text-[13px] text-muted-foreground">There&apos;s no receipt yet. Receipts are created once a payment is captured.</p>
      ) : (
        <>
          <DetailList
            items={[
              { label: "Receipt number", value: r.receipt_number },
              { label: "Financial year", value: r.financial_year },
              { label: "Email", value: r.email_sent_at ? `Sent to ${r.sent_to_email} on ${formatDate(r.email_sent_at)}` : "Not emailed yet", wide: true },
            ]}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline" disabled={downloading || !r.pdf_ready}
              onClick={async () => {
                setDownloading(true);
                await receiptsApi.download(r.id, r.receipt_number).catch((err) => toast.error(errorMessage(err)));
                setDownloading(false);
              }}
            >{downloading ? <Spinner /> : <FileDown />}
                Download PDF
            </Button>
            {can("donations.manage") && (
              <Button size="sm" variant="outline" onClick={() => resend.mutate(undefined)} disabled={resend.isPending}>{resend.isPending ? <Spinner /> : <Send />}
                {r.email_sent_at ? "Resend email" : "Email receipt"}
              </Button>
            )}
          </div>
        </>
      )}
    </DetailSection>
  );
}
