"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, FilterBar, Pagination, SearchInput } from "@/components/ui/data";
import { Badge, PageHeader, Select } from "@/components/ui/primitives";
import { auditApi } from "@/lib/api/endpoints/preview";
import { formatDateTime, humanize } from "@/lib/format";
import type { AuditEntry } from "@/types/api";

const ACTIONS: AuditEntry["action"][] = ["create", "update", "delete", "login", "refund", "cancel", "export"];
const TONE: Record<AuditEntry["action"], "green" | "blue" | "red" | "gray" | "amber"> = {
  create: "green", update: "blue", delete: "red", login: "gray", refund: "amber", cancel: "amber", export: "gray",
};

function formatChange(value: unknown): string {
  if (value === null || value === undefined || value === "") return "∅";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const query = { page, action, search };
  const list = useQuery({ queryKey: ["audit", query], queryFn: () => auditApi.list(query), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader title="Audit log" preview description="Who changed what in the dashboard, and when." />
      <FilterBar>
        <SearchInput onSearch={(q) => { setSearch(q); setPage(1); }} placeholder="Person, record type, record" />
        <Select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="sm:w-40">
          <option value="">Any action</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{humanize(a)}</option>)}
        </Select>
      </FilterBar>
      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(e) => e.id}
        empty="No activity matches."
        columns={[
          { header: "When", cell: (e) => <span className="whitespace-nowrap">{formatDateTime(e.created_at)}</span> },
          { header: "Who", cell: (e) => <div><p>{e.actor}</p><p className="text-xs text-muted">{e.actor_role === "superadmin" ? "Superadmin" : "Staff"} · {e.ip_address}</p></div> },
          { header: "Action", cell: (e) => <Badge tone={TONE[e.action]}>{humanize(e.action)}</Badge> },
          { header: "Record", cell: (e) => <div><p>{e.object_repr}</p><p className="text-xs text-muted">{e.model}</p></div> },
          {
            header: "Changes",
            cell: (e) =>
              Object.keys(e.changes).length === 0 ? (
                <span className="text-muted">—</span>
              ) : (
                <ul className="space-y-0.5 text-xs">
                  {Object.entries(e.changes).map(([field, [from, to]]) => (
                    <li key={field}>
                      <span className="text-muted">{field}:</span> <s className="text-danger">{formatChange(from)}</s> → <span className="text-success">{formatChange(to)}</span>
                    </li>
                  ))}
                </ul>
              ),
          },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />
    </>
  );
}
