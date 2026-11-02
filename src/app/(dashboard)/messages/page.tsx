"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Mail, Phone } from "lucide-react";
import { useState } from "react";
import { DataTable, FilterBar, Pagination, SearchInput } from "@/components/ui/data";
import { Modal } from "@/components/ui/overlays";
import { Badge, Button, Field, PageHeader, Select, StatusBadge, Textarea } from "@/components/ui/primitives";
import { inquiriesApi } from "@/lib/api/endpoints/admin";
import { formatDateTime, humanize, timeAgo } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { Inquiry, InquiryStatus } from "@/types/api";

const STATUSES: InquiryStatus[] = ["new", "in_progress", "responded", "closed"];
const TYPES = ["general", "volunteer", "csr", "donation", "media", "other"];

export default function MessagesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Inquiry | null>(null);

  const query = { page, status, inquiry_type: type, search };
  const list = useQuery({
    queryKey: ["inquiries", query],
    queryFn: () => inquiriesApi.list(query),
    placeholderData: keepPreviousData,
  });

  const filter = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <PageHeader title="Contact messages" description="Messages sent from the website contact form." />
      <FilterBar>
        <SearchInput onSearch={filter(setSearch)} placeholder="Search name, email, subject" />
        <Select value={status} onChange={(e) => filter(setStatus)(e.target.value)} className="sm:w-40">
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
        </Select>
        <Select value={type} onChange={(e) => filter(setType)(e.target.value)} className="sm:w-44">
          <option value="">Any type</option>
          {TYPES.map((t) => <option key={t} value={t}>{t === "csr" ? "CSR" : humanize(t)}</option>)}
        </Select>
      </FilterBar>

      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(m) => m.id}
        onRowClick={setOpen}
        empty="No messages match."
        columns={[
          { header: "From", cell: (m) => <span className={m.status === "new" ? "font-semibold" : ""}>{m.full_name}</span> },
          { header: "Subject", cell: (m) => <span className="line-clamp-1">{m.subject}</span> },
          { header: "Type", cell: (m) => <Badge tone="blue">{m.inquiry_type === "csr" ? "CSR" : humanize(m.inquiry_type)}</Badge> },
          { header: "Status", cell: (m) => <StatusBadge status={m.status} /> },
          { header: "Received", cell: (m) => timeAgo(m.created_at) },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />

      {open && <MessageModal key={open.id} message={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function MessageModal({ message, onClose }: { message: Inquiry; onClose: () => void }) {
  const [status, setStatus] = useState<InquiryStatus>(message.status === "new" ? "in_progress" : message.status);
  const [notes, setNotes] = useState(message.admin_notes);
  const save = useAction(() => inquiriesApi.update(message.id, { status, admin_notes: notes }), {
    invalidate: [["inquiries"], ["dashboard"]],
    success: "Message updated.",
  });
  const replyHref = `mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject}`)}`;

  return (
    <Modal
      open
      onClose={onClose}
      title={message.subject}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>
        </>
      }
    >
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
          <span className="font-medium text-ink">{message.full_name}</span>
          {message.organization && <span>{message.organization}</span>}
          <a href={replyHref} className="flex items-center gap-1 text-brand hover:underline"><Mail className="size-3.5" />{message.email}</a>
          {message.phone && <a href={`tel:${message.phone}`} className="flex items-center gap-1 hover:text-ink"><Phone className="size-3.5" />{message.phone}</a>}
          <span>{formatDateTime(message.created_at)}</span>
        </div>
        <p className="whitespace-pre-wrap rounded-lg bg-subtle p-4 text-ink">{message.message}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as InquiryStatus)}>
              {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
            </Select>
          </Field>
          <Field label="Internal notes" hint="Only visible to the team." className="sm:col-span-2">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </Field>
        </div>
        <a href={replyHref} className="inline-flex items-center gap-2 text-brand hover:underline">
          <Mail className="size-4" /> Reply by email
        </a>
      </div>
    </Modal>
  );
}
