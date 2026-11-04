"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList } from "@/components/shared/detail";
import { SearchInput } from "@/components/shared/filters";
import { DetailSheet } from "@/components/shared/overlays";
import { PageHeader } from "@/components/shared/page";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { auditLogApi } from "@/lib/api/endpoints/admin";
import { formatDateTime, initialsOf, timeAgo } from "@/lib/format";
import type { AuditLogEntry } from "@/types/api";

const ENTITY_TYPES = ["user", "program", "gallery photo", "impact stat", "about", "team", "hero", "donation", "monthly donation", "settings"];

/** Read-only record of every change made in the dashboard. Nothing here can be edited or deleted. */
export default function AuditLogPage() {
  const [filters, setFilters] = useState({ search: "", entity_type: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AuditLogEntry | null>(null);
  const query = { ...filters, page };
  const log = useQuery({ queryKey: ["audit-log", query], queryFn: () => auditLogApi.list(query), placeholderData: keepPreviousData });
  const onSearch = useCallback((search: string) => {
    setFilters((f) => ({ ...f, search }));
    setPage(1);
  }, []);

  return (
    <>
      <PageHeader eyebrow="Governance" title="Audit log" description="Who changed what, and when: accounts, refunds, cancellations, settings and website content. Entries can't be edited or removed." />
      <Card>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex-1 sm:[&>div]:w-full">
            <SearchInput onSearch={onSearch} label="Search the audit log" placeholder="Search by person or what was changed" />
          </div>
          <NativeSelect aria-label="Type of change" value={filters.entity_type} onChange={(e) => { setFilters((f) => ({ ...f, entity_type: e.target.value })); setPage(1); }} className="sm:w-48">
            <NativeSelectOption value="">Everything</NativeSelectOption>
            {ENTITY_TYPES.map((t) => <NativeSelectOption key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <DataTable
          rows={log.data?.results}
          loading={log.isLoading}
          error={log.error}
          onRetry={() => log.refetch()}
          rowKey={(a) => a.id}
          onRowClick={setOpen}
          selectedKey={open?.id}
          rowLabel={(a) => `Open ${a.action} ${a.entity_label}`}
          empty={{ title: Object.values(filters).some(Boolean) ? "No changes match" : "No changes recorded yet" }}
          columns={[
            {
              header: "Change",
              primary: true,
              cell: (a) => (
                <span className="flex items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[11px] font-semibold text-navy" aria-hidden>{initialsOf(a.user_name)}</span>
                  <span className="min-w-0 leading-tight">
                    <span className="block text-[13px] text-navy"><span className="font-semibold">{a.user_name}</span> {a.action} {a.entity_type === "settings" ? "" : `${a.entity_type} `}<span className="font-medium">{a.entity_label}</span></span>
                  </span>
                </span>
              ),
            },
            { header: "When", primary: true, cell: (a) => <span className="whitespace-nowrap text-muted-foreground" title={formatDateTime(a.created_at)}>{timeAgo(a.created_at)}</span> },
          ]}
        />
        <Pagination page={page} count={log.data?.count ?? 0} onChange={setPage} />
      </Card>
      {open && (
        <DetailSheet open onClose={() => setOpen(null)} title={`${open.action[0].toUpperCase()}${open.action.slice(1)} ${open.entity_type}`} subtitle={open.entity_label}>
          <DetailList
            items={[
              { label: "By", value: open.user_name },
              { label: "When", value: formatDateTime(open.created_at) },
            ]}
          />
          <Changes before={open.old_value} after={open.new_value} />
        </DetailSheet>
      )}
    </>
  );
}

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "–" : typeof v === "string" && /^(data:image|blob:)/.test(v) ? "(image)" : String(v));

function Changes({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  if (!keys.length) return null;
  return (
    <div className="mt-6">
      <h3 className="mb-2 text-sm font-semibold text-navy">What changed</h3>
      <div className="overflow-hidden rounded-control border">
        <table className="w-full text-[13px]">
          <thead className="bg-page text-left text-xs text-muted-foreground">
            <tr><th className="px-3 py-2 font-medium">Field</th><th className="px-3 py-2 font-medium">Before</th><th className="px-3 py-2 font-medium">After</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {keys.map((k) => (
              <tr key={k} className="align-top">
                <td className="px-3 py-2 font-mono text-xs text-navy">{k}</td>
                <td className="px-3 py-2 text-muted-foreground line-through decoration-danger/40">{show(before?.[k])}</td>
                <td className="px-3 py-2 text-navy">{show(after?.[k])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
