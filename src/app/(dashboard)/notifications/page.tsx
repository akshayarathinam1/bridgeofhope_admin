"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Mail, MessageSquare } from "lucide-react";
import { useState } from "react";
import { DataTable, FilterBar, Pagination, SearchInput } from "@/components/ui/data";
import { Button, PageHeader, Select, StatusBadge } from "@/components/ui/primitives";
import { notificationsApi } from "@/lib/api/endpoints/preview";
import { formatDateTime, humanize } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { NotificationEntry } from "@/types/api";

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [channel, setChannel] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const query = { page, channel, status, search };
  const list = useQuery({ queryKey: ["notifications", query], queryFn: () => notificationsApi.list(query), placeholderData: keepPreviousData });
  const retry = useAction((n: NotificationEntry) => notificationsApi.retry(n.id), {
    invalidate: [["notifications"]],
    success: (r) => r.message,
  });

  return (
    <>
      <PageHeader title="Notifications log" preview description="Every email and SMS the system sent: receipts, alerts and sign-in codes." />
      <FilterBar>
        <SearchInput onSearch={(q) => { setSearch(q); setPage(1); }} placeholder="Recipient, subject" />
        <Select value={channel} onChange={(e) => { setChannel(e.target.value); setPage(1); }} className="sm:w-36">
          <option value="">Email + SMS</option>
          <option value="email">Email</option>
          <option value="sms">SMS</option>
        </Select>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-36">
          <option value="">Any status</option>
          <option value="sent">Sent</option>
          <option value="queued">Queued</option>
          <option value="failed">Failed</option>
        </Select>
      </FilterBar>
      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(n) => n.id}
        empty="Nothing sent yet."
        columns={[
          { header: "", cell: (n) => (n.channel === "email" ? <Mail className="size-4 text-muted" aria-label="Email" /> : <MessageSquare className="size-4 text-muted" aria-label="SMS" />) },
          { header: "To", cell: (n) => n.recipient },
          { header: "Message", cell: (n) => <div><p>{n.subject}</p><p className="text-xs text-muted">{humanize(n.template)} · {n.related}</p></div> },
          { header: "Status", cell: (n) => <div><StatusBadge status={n.status} />{n.error && <p className="mt-1 text-xs text-danger">{n.error}</p>}</div> },
          { header: "Sent", cell: (n) => <span className="whitespace-nowrap">{formatDateTime(n.created_at)}</span> },
          {
            header: "",
            className: "md:text-right",
            cell: (n) => n.status === "failed" && n.channel === "email" && (
              <Button size="sm" variant="secondary" loading={retry.isPending && retry.variables?.id === n.id} onClick={() => retry.mutate(n)}>Retry</Button>
            ),
          },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />
    </>
  );
}
