"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Mail, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList } from "@/components/shared/detail";
import { FilterBar, SearchInput } from "@/components/shared/filters";
import { FormField } from "@/components/shared/form-field";
import { InboxRowActions } from "@/components/shared/inbox-row-actions";
import { ConfirmDialog, DetailSheet } from "@/components/shared/overlays";
import { ErrorState, LoadingState, PageHeader } from "@/components/shared/page";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { enquiriesApi } from "@/lib/api/endpoints/admin";
import { LIVE_REFETCH_MS } from "@/lib/config";
import { formatDate, formatDateTime, initialsOf } from "@/lib/format";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { useAction, useOpenParam } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Enquiry, EnquiryStatus } from "@/types/api";

const STATUSES: [EnquiryStatus, string][] = [["new", "New"], ["in_progress", "In progress"], ["resolved", "Resolved"]];

export default function EnquiriesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useOpenParam();

  const query = { page, status, search };
  // Poll so messages sent from the website's Contact page appear without a reload.
  const list = useQuery({ queryKey: ["enquiries", query], queryFn: () => enquiriesApi.list(query), placeholderData: keepPreviousData, refetchInterval: LIVE_REFETCH_MS });
  const onSearch = useCallback((q: string) => {
    setSearch(q);
    setPage(1);
  }, []);

  return (
    <>
      <PageHeader eyebrow="Inbox" title="Contact Enquiries" description="Messages sent through the website contact form. New ones are shown in bold." />
      <Tabs value={status} onValueChange={(s) => { setStatus(s); setPage(1); }} className="mb-5">
        <TabsList>
          {[["", "All"], ...STATUSES].map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <Card>
        <FilterBar>
          <SearchInput onSearch={onSearch} label="Search enquiries" placeholder="Name, email or subject" />
        </FilterBar>
        <DataTable
          rows={list.data?.results}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(e) => e.id}
          onRowClick={(e) => setOpenId(e.id)}
          rowLabel={(e) => `Open enquiry from ${e.full_name}: ${e.subject}`}
          empty={
            status || search
              ? { icon: <Mail />, title: "No enquiries match", description: "Try another status or search." }
              : { icon: <Mail />, title: "No enquiries yet", description: "Messages sent from the website's Contact page will appear here." }
          }
          columns={[
            {
              header: "From",
              primary: true,
              cell: (e) => (
                <span className="flex items-center gap-3">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", e.status === "new" ? "bg-orange-soft text-orange" : "bg-navy-soft text-navy")} aria-hidden>
                    {initialsOf(e.full_name)}
                  </span>
                  <span className="leading-tight">
                    <span className={cn("block", e.status === "new" ? "font-semibold" : "font-medium")}>{e.full_name}</span>
                    <span className="hidden text-xs text-muted-foreground xl:block">{e.email}</span>
                  </span>
                </span>
              ),
            },
            { header: "Subject", cell: (e) => <span className={cn("line-clamp-1 max-w-80", e.status === "new" && "font-medium")}>{e.subject}</span> },
            { header: "Date", primary: true, cell: (e) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(e.created_at)}</span> },
            { header: "Status", cell: (e) => <StatusBadge status={e.status} /> },
            {
              header: "Actions",
              hideOnMobile: true,
              align: "right",
              cell: (e) => (
                <InboxRowActions
                  item={e}
                  kind="enquiry"
                  replySubject={`Re: ${e.subject}`}
                  onView={() => setOpenId(e.id)}
                  update={enquiriesApi.update}
                  remove={enquiriesApi.remove}
                  invalidate={[["enquiries"], ["enquiry", e.id]]}
                />
              ),
            },
          ]}
        />
        <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />
      </Card>

      {openId && <OpenEnquiry id={Number(openId)} onClose={() => setOpenId(null)} />}
    </>
  );
}

/** Loads the enquiry by id, so links from the dashboard and notifications open it directly. */
function OpenEnquiry({ id, onClose }: { id: number; onClose: () => void }) {
  const detail = useQuery({ queryKey: ["enquiry", id], queryFn: () => enquiriesApi.get(id) });
  if (detail.data) return <EnquiryPanel key={detail.data.updated_at} enquiry={detail.data} onClose={onClose} />;
  return (
    <DetailSheet open onClose={onClose} title="Enquiry">
      {detail.error ? <ErrorState error={detail.error} /> : <LoadingState />}
    </DetailSheet>
  );
}

function EnquiryPanel({ enquiry, onClose }: { enquiry: Enquiry; onClose: () => void }) {
  const [status, setStatus] = useState<EnquiryStatus>(enquiry.status);
  const [notes, setNotes] = useState(enquiry.admin_notes);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const invalidate = [["enquiries"], ["enquiry", enquiry.id], ["dashboard"], ["notifications"]];
  const save = useAction(() => enquiriesApi.update(enquiry.id, { status, admin_notes: notes }), { invalidate, success: "Enquiry updated." });
  const remove = useAction(() => enquiriesApi.remove(enquiry.id), { invalidate, success: "Enquiry deleted." });
  const dirty = status !== enquiry.status || notes !== enquiry.admin_notes;
  useUnsavedChanges(dirty);
  const replyHref = `mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject}`)}`;

  return (
    <DetailSheet
      open
      onClose={onClose}
      dirty={dirty}
      title={enquiry.subject}
      subtitle={`From ${enquiry.full_name} · ${formatDateTime(enquiry.created_at)}`}
      footer={
        <>
          <Button variant="destructive" onClick={() => setConfirmDelete(true)} className="sm:mr-auto"><Trash2 className="size-4" /> Delete</Button>
          <Button variant="outline" asChild>
            <a href={replyHref}><Mail aria-hidden /> Reply by email</a>
          </Button>
          <Button disabled={save.isPending || !dirty} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{save.isPending && <Spinner />} Save</Button>
        </>
      }
    >
      <div className="space-y-6">
        <DetailList
          items={[
            { label: "Name", value: enquiry.full_name },
            { label: "Email", value: <a href={replyHref} className="hover:underline">{enquiry.email}</a> },
            { label: "Phone", value: enquiry.phone ? <a href={`tel:${enquiry.phone}`} className="hover:underline">{enquiry.phone}</a> : "—" },
            { label: "Organisation", value: enquiry.organization || "—" },
          ]}
        />
        <div>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Message</h3>
          <p className="whitespace-pre-wrap rounded-control border-l-[3px] border-orange bg-page/70 p-4 text-sm leading-relaxed text-navy">{enquiry.message}</p>
        </div>
        <div className="space-y-4 border-t border-line pt-5">
          <FormField label="Status">
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as EnquiryStatus)}>
              {STATUSES.map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </FormField>
          <FormField label="Internal notes" hint="Only your team sees these. The sender never does.">
            <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was done, who is handling it…" />
          </FormField>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this enquiry?"
        confirmLabel="Delete enquiry"
        loading={remove.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => { setConfirmDelete(false); onClose(); } })}
        message={`The message from ${enquiry.full_name} and its notes will be removed for everyone. This can't be undone.`}
      />
    </DetailSheet>
  );
}
