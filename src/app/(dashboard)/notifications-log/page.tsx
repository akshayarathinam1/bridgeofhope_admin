"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Mail, MessageCircle, RotateCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { SearchInput } from "@/components/shared/filters";
import { PageHeader } from "@/components/shared/page";
import { ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { notificationLogApi } from "@/lib/api/endpoints/admin";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { NotificationLogEntry } from "@/types/api";

const TEMPLATE_LABEL: Record<string, string> = {
  receipt_80g: "80G receipt",
  thank_you: "Thank-you message",
};

function SendStatus({ status }: { status: NotificationLogEntry["status"] }) {
  if (status === "sent") return <ToneBadge tone="success">Sent</ToneBadge>;
  if (status === "queued") return <ToneBadge tone="pending">Queued</ToneBadge>;
  return <ToneBadge tone="failed">Failed</ToneBadge>;
}

export default function NotificationsLogPage() {
  const [filters, setFilters] = useState({ search: "", channel: "", status: "" });
  const [page, setPage] = useState(1);
  const query = { ...filters, page };
  const log = useQuery({ queryKey: ["notification-log", query], queryFn: () => notificationLogApi.list(query), placeholderData: keepPreviousData });
  const update = (values: Partial<typeof filters>) => {
    setFilters((f) => ({ ...f, ...values }));
    setPage(1);
  };
  const onSearch = useCallback((search: string) => {
    setFilters((f) => ({ ...f, search }));
    setPage(1);
  }, []);

  return (
    <>
      <PageHeader eyebrow="Governance" title="Notifications log" description="Every receipt email and WhatsApp message sent to donors, and the ones that failed. Retry a failed one once the problem is fixed." />
      <Card>
        <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex-1 sm:[&>div]:w-full">
            <SearchInput onSearch={onSearch} label="Search notifications" placeholder="Search by email or phone" />
          </div>
          <Tabs value={filters.status} onValueChange={(status) => update({ status })}>
            <TabsList aria-label="Status">
              <TabsTrigger value="">All</TabsTrigger>
              <TabsTrigger value="failed">Failed</TabsTrigger>
              <TabsTrigger value="sent">Sent</TabsTrigger>
            </TabsList>
          </Tabs>
          <NativeSelect aria-label="Channel" value={filters.channel} onChange={(e) => update({ channel: e.target.value })} className="lg:w-40">
            <NativeSelectOption value="">All channels</NativeSelectOption>
            <NativeSelectOption value="email">Email</NativeSelectOption>
            <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
          </NativeSelect>
        </div>
        <DataTable
          rows={log.data?.results}
          loading={log.isLoading}
          error={log.error}
          onRetry={() => log.refetch()}
          rowKey={(n) => n.id}
          rowClassName={(n) => (n.status === "failed" ? "bg-danger-soft/40" : undefined)}
          empty={{ title: Object.values(filters).some(Boolean) ? "Nothing matches" : "Nothing sent yet" }}
          columns={[
            {
              header: "Sent to",
              primary: true,
              cell: (n) => (
                <span className="flex items-center gap-2.5">
                  {n.channel === "email" ? <Mail className="size-4 shrink-0 text-navy" aria-label="Email" /> : <MessageCircle className="size-4 shrink-0 text-success" aria-label="WhatsApp" />}
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate font-mono text-[12.5px] text-navy">{n.recipient}</span>
                    <span className="text-xs text-muted-foreground">{TEMPLATE_LABEL[n.template] ?? n.template}</span>
                  </span>
                </span>
              ),
            },
            { header: "When", cell: (n) => <span className="text-muted-foreground">{formatDateTime(n.sent_at ?? n.created_at)}</span>, className: "hidden md:table-cell" },
            { header: "Donation", cell: (n) => <Link href={`/donations?open=${n.donation_id}`} className="text-[13px] font-medium text-orange hover:text-orange-dark" onClick={(e) => e.stopPropagation()}>View</Link>, className: "hidden lg:table-cell" },
            {
              header: "Status",
              primary: true,
              cell: (n) => (
                <span className="leading-tight">
                  <SendStatus status={n.status} />
                  {n.error && <span className="mt-1 block text-xs text-danger">{n.error}</span>}
                </span>
              ),
            },
            { header: "", cell: (n) => n.status === "failed" && <RetryButton entry={n} /> },
          ]}
        />
        <Pagination page={page} count={log.data?.count ?? 0} onChange={setPage} />
      </Card>
    </>
  );
}

function RetryButton({ entry }: { entry: NotificationLogEntry }) {
  const retry = useAction(() => notificationLogApi.retry(entry.id), { invalidate: [["notification-log"]], success: (r) => r.message });
  return (
    <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(undefined)} aria-label={`Retry ${entry.channel} to ${entry.recipient}`}>
      {retry.isPending ? <Spinner /> : <RotateCw />} Retry
    </Button>
  );
}
