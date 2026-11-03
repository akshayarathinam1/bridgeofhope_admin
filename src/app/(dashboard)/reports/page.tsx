"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, CalendarDays, CalendarRange, FileDown, HeartHandshake, RotateCcw, Sun, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { FormField } from "@/components/shared/form-field";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { reportsApi } from "@/lib/api/endpoints/admin";
import { RANGE_LABEL, formatDate, formatINR, formatNumber, presetRange, type RangePreset } from "@/lib/format";
import { errorMessage } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Report, ReportFormat, ReportType, ValueKind } from "@/types/api";

const REPORTS: { value: ReportType; label: string; description: string; icon: LucideIcon }[] = [
  { value: "daily", label: "Daily donations", description: "Successful donations and refunds for each day.", icon: Sun },
  { value: "monthly", label: "Monthly donations", description: "Totals for each month in the range.", icon: CalendarDays },
  { value: "yearly", label: "Yearly donations", description: "Totals for each calendar year in the range.", icon: CalendarRange },
  { value: "cause", label: "Cause-wise donations", description: "How much each of the five programs received.", icon: HeartHandshake },
  { value: "transactions", label: "Transaction summary", description: "Payment attempts by outcome, with the success rate.", icon: ArrowLeftRight },
  { value: "refunds", label: "Refund summary", description: "Every refund requested in the range and its status.", icon: RotateCcw },
];

const FORMATS: { value: ReportFormat; label: string }[] = [
  { value: "csv", label: "CSV" },
  { value: "xlsx", label: "Excel" },
  { value: "pdf", label: "PDF" },
];

function formatValue(value: string | number, kind: ValueKind) {
  if (kind === "inr") return formatINR(Number(value));
  if (kind === "number") return formatNumber(Number(value));
  if (kind === "percent") return `${value}%`;
  if (kind === "date") return formatDate(String(value));
  return String(value);
}

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>("monthly");
  const [preset, setPreset] = useState<RangePreset | "custom">("fy");
  const [custom, setCustom] = useState(() => presetRange("30d"));
  const [submitted, setSubmitted] = useState<{ type: ReportType; from: string; to: string } | null>(null);
  const [error, setError] = useState("");
  const range = preset === "custom" ? custom : presetRange(preset);

  const report = useQuery({
    queryKey: ["report", submitted],
    queryFn: () => (submitted ? reportsApi.get(submitted.type, submitted.from, submitted.to) : Promise.reject(new Error("No report chosen"))),
    enabled: !!submitted,
  });

  function generate(e: FormEvent) {
    e.preventDefault();
    if (!range.from || !range.to) return setError("Choose a start and end date.");
    if (range.from > range.to) return setError("The start date must be before the end date.");
    setError("");
    setSubmitted({ type, from: range.from, to: range.to });
  }

  return (
    <>
      <PageHeader eyebrow="Insights" title="Reports" description="Summaries of donations, payments and refunds, ready to export as CSV, Excel or PDF." />

      <Card>
        <CardHeader>
          <CardTitle>Build a report</CardTitle>
          <CardDescription>Pick a report and a period, then generate it.</CardDescription>
        </CardHeader>
        <form onSubmit={generate} className="space-y-5 px-5 pb-5 sm:px-6" noValidate>
          <div role="radiogroup" aria-label="Report" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {REPORTS.map((r) => {
              const selected = r.value === type;
              return (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setType(r.value)}
                  className={cn(
                    "flex items-start gap-3 rounded-panel border p-4 text-left transition-colors",
                    selected ? "border-orange bg-orange-soft/60 ring-1 ring-orange" : "border-line hover:border-navy/25 hover:bg-page/60",
                  )}
                >
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-control", selected ? "bg-orange text-white" : "bg-navy-soft text-navy")} aria-hidden>
                    <r.icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-navy">{r.label}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{r.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 border-t border-line pt-5 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_auto] md:items-start">
          <FormField label="Date range" error={error}>
            <NativeSelect value={preset} onChange={(e) => setPreset(e.target.value as RangePreset | "custom")}>
              {(["30d", "month", "6m", "12m", "fy"] as const).map((p) => <NativeSelectOption key={p} value={p}>{RANGE_LABEL[p]}</NativeSelectOption>)}
              <NativeSelectOption value="custom">Custom dates</NativeSelectOption>
            </NativeSelect>
          </FormField>
          {preset === "custom" ? (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="From"><Input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></FormField>
              <FormField label="To"><Input type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></FormField>
            </div>
          ) : (
            <span className="hidden md:block" />
          )}
          <Button type="submit" variant="navy" className="md:mt-[26px]" disabled={report.isFetching}>{report.isFetching && <Spinner />} Generate report</Button>
          </div>
        </form>
      </Card>

      <div className="mt-6">
        {!submitted ? (
          <Card>
            <EmptyState title="No report yet" description="Choose a report and a date range, then generate it. You can export it as CSV, Excel or PDF." />
          </Card>
        ) : report.error ? (
          <Card><ErrorState error={report.error} onRetry={() => report.refetch()} /></Card>
        ) : (
          <ReportResult submitted={submitted} loading={report.isFetching && !report.data} data={report.data} />
        )}
      </div>
    </>
  );
}

function ReportResult({ submitted, data, loading }: { submitted: { type: ReportType; from: string; to: string }; data: Report | undefined; loading: boolean }) {
  const [exporting, setExporting] = useState<ReportFormat | null>(null);
  const title = REPORTS.find((r) => r.value === submitted.type)!.label;
  const hasData = !!data && data.rows.some((row) => data.columns.some((c) => (c.kind === "number" || c.kind === "inr") && Number(row[c.key]) > 0));

  async function exportAs(format: ReportFormat) {
    setExporting(format);
    try {
      await reportsApi.export(submitted.type, format, submitted.from, submitted.to);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{`${title} · ${formatDate(submitted.from)} – ${formatDate(submitted.to)}`}</CardTitle>
        {hasData && (
          <CardAction className="flex gap-2">
            {FORMATS.map((f) => (
              <Button key={f.value} size="sm" variant="outline" disabled={!!exporting} onClick={() => exportAs(f.value)}>
                {exporting === f.value ? <Spinner /> : <FileDown />}
                {f.label}
              </Button>
            ))}
          </CardAction>
        )}
      </CardHeader>
      {data && hasData && (
        <dl className={cn("mx-5 mb-5 grid grid-cols-2 gap-3 sm:mx-6", data.summary.length === 3 ? "md:grid-cols-3" : "md:grid-cols-4")}>
          {data.summary.map((s) => (
            <div key={s.label} className="rounded-control bg-page/70 px-4 py-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{s.label}</dt>
              <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-navy">{formatValue(s.value, s.kind)}</dd>
            </div>
          ))}
        </dl>
      )}
      {data && !hasData ? (
        <EmptyState title="Nothing in this period" description="There were no matching records between these dates. Try a wider range." />
      ) : (
        <DataTable
          rows={data?.rows}
          loading={loading}
          rowKey={(row) => Object.values(row).join("|")}
          empty={{ title: "Nothing in this period" }}
          columns={(data?.columns ?? []).map((c, i, all) => ({
            header: c.label,
            align: c.kind === "inr" || c.kind === "number" ? ("right" as const) : undefined,
            primary: i === 0 || i === all.length - 1,
            cell: (row: Record<string, string | number>) => formatValue(row[c.key], c.kind),
          }))}
        />
      )}
    </Card>
  );
}
