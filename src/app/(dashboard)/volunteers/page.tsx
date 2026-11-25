"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Trash2, Users } from "lucide-react";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailSection } from "@/components/shared/detail";
import { InboxRowActions } from "@/components/shared/inbox-row-actions";
import { DetailSheet } from "@/components/shared/overlays";
import { ErrorState, PageHeader } from "@/components/shared/page";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { volunteersApi } from "@/lib/api/endpoints/admin";
import { formatDate, timeAgo } from "@/lib/format";
import { useOpenParam } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { VolunteerApp, VolunteerStatus } from "@/types/api";

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
];

function parseArea(subject: string) {
  const m = subject.match(/Volunteer Application\s*[–-]\s*(.+)/i);
  return m ? m[1].trim() : "General";
}

function parseAvailability(message: string) {
  const m = message.match(/Availability:\s*(.+)/i);
  return m ? m[1].trim() : null;
}

function parseMotivation(message: string) {
  return message.split(/\n\nArea of interest:/i)[0].trim();
}

export default function VolunteersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [openId, setOpenId] = useOpenParam();

  const query = { page, status, search: "" };
  const list = useQuery({
    queryKey: ["volunteers", query],
    queryFn: () => volunteersApi.list(query),
  });

  const selected = list.data?.results.find((v) => String(v.id) === openId);

  return (
    <>
      <PageHeader
        eyebrow="Website"
        title="Volunteers"
        description="Applicants who want to contribute their time and skills to Bridge of Hope."
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 sm:px-6">
          <Tabs value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <TabsList>
              {STATUS_TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  {t.value === "" && list.data && (
                    <span className="ml-1.5 rounded-full bg-navy/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-navy">
                      {list.data.count}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <DataTable
            rows={list.data?.results}
            loading={!list.data}
            rowKey={(r) => r.id}
            onRowClick={(r) => setOpenId(String(r.id))}
            rowLabel={(r) => `Open application from ${r.full_name}`}
            empty={
              status
                ? { icon: <Users />, title: "No applications with this status", description: "Try another tab." }
                : { icon: <Users />, title: "No volunteer applications yet", description: "When someone fills in the Get Involved form on the website, their application appears here." }
            }
            columns={[
              {
                header: "Applicant",
                primary: true,
                cell: (r) => (
                  <span className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy/10 text-sm font-bold uppercase text-navy">
                      {r.full_name.charAt(0)}
                    </span>
                    <span>
                      <span className={cn("block text-sm text-navy", r.status === "new" ? "font-semibold" : "font-medium")}>
                        {r.full_name}
                      </span>
                      <span className="block text-xs text-grey">{r.email}</span>
                    </span>
                  </span>
                ),
              },
              {
                header: "Area",
                cell: (r) => (
                  <span className="rounded-md bg-page px-2 py-1 text-xs font-medium text-navy">
                    {parseArea(r.subject)}
                  </span>
                ),
              },
              {
                header: "Availability",
                cell: (r) => (
                  <span className="text-sm text-muted-foreground">
                    {parseAvailability(r.message) ?? "—"}
                  </span>
                ),
              },
              { header: "Applied", cell: (r) => <span className="text-muted-foreground">{timeAgo(r.created_at)}</span> },
              { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              {
                header: "Actions",
                hideOnMobile: true,
                align: "right",
                cell: (r) => (
                  <InboxRowActions
                    item={r}
                    kind="application"
                    replySubject="Re: Your volunteer application – Bridge of Hope"
                    onView={() => setOpenId(String(r.id))}
                    update={volunteersApi.update}
                    remove={volunteersApi.remove}
                    invalidate={[["volunteers"]]}
                  />
                ),
              },
            ]}
          />
        )}

        {list.data && list.data.count > 20 && (
          <Pagination page={page} count={list.data.count} onChange={setPage} />
        )}
      </Card>

      <DetailSheet
        open={!!openId}
        onClose={() => setOpenId(null)}
        title={selected ? selected.full_name : "Volunteer application"}
        subtitle={selected ? `Applied ${formatDate(selected.created_at)} · ${parseArea(selected.subject)}` : undefined}
      >
        {selected && (
          <VolunteerDetail
            volunteer={selected}
            onUpdated={() => { qc.invalidateQueries({ queryKey: ["volunteers"] }); }}
            onDeleted={() => { setOpenId(null); qc.invalidateQueries({ queryKey: ["volunteers"] }); }}
          />
        )}
      </DetailSheet>
    </>
  );
}

function VolunteerDetail({
  volunteer,
  onUpdated,
  onDeleted,
}: {
  volunteer: VolunteerApp;
  onUpdated: () => void;
  onDeleted: () => void;
}) {
  const [notes, setNotes] = useState(volunteer.admin_notes);
  const [status, setStatus] = useState<VolunteerStatus>(volunteer.status);

  const save = useMutation({
    mutationFn: () => volunteersApi.update(volunteer.id, { status, admin_notes: notes }),
    onSuccess: onUpdated,
  });

  const del = useMutation({
    mutationFn: () => volunteersApi.remove(volunteer.id),
    onSuccess: onDeleted,
  });

  return (
    <div className="space-y-6">
      {/* Contact info */}
      <DetailSection title="Contact">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Email</dt>
          <dd>
            <a href={`mailto:${volunteer.email}`} className="text-orange hover:underline">
              {volunteer.email}
            </a>
          </dd>
          {volunteer.phone && (
            <>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{volunteer.phone}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Applied</dt>
          <dd>{formatDate(volunteer.created_at)}</dd>
          <dt className="text-muted-foreground">Area</dt>
          <dd>
            <span className="rounded-md bg-page px-2 py-1 text-xs font-medium text-navy">
              {parseArea(volunteer.subject)}
            </span>
          </dd>
          {parseAvailability(volunteer.message) && (
            <>
              <dt className="text-muted-foreground">Availability</dt>
              <dd>{parseAvailability(volunteer.message)}</dd>
            </>
          )}
        </dl>
      </DetailSection>

      {/* Motivation */}
      <DetailSection title="Why they want to volunteer">
        <p className="whitespace-pre-wrap text-sm text-navy/80">{parseMotivation(volunteer.message)}</p>
      </DetailSection>

      {/* Status & notes */}
      <DetailSection title="Review">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Status</label>
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as VolunteerStatus)} className="w-full">
              <NativeSelectOption value="new">New</NativeSelectOption>
              <NativeSelectOption value="in_progress">In progress</NativeSelectOption>
              <NativeSelectOption value="resolved">Resolved</NativeSelectOption>
            </NativeSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Internal notes</label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes visible only to admins…"
              rows={4}
            />
          </div>
          <Button
            variant="navy"
            className="w-full"
            onClick={() => save.mutate()}
            disabled={save.isPending}
          >
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </DetailSection>

      {/* Actions */}
      <DetailSection title="Actions">
        <div className="flex flex-col gap-2">
          <Button variant="outline" asChild>
            <a href={`mailto:${volunteer.email}?subject=Re: Your volunteer application – Bridge of Hope`}>
              <Mail className="size-4" /> Reply by email
            </a>
          </Button>
          <Button
            variant="outline"
            className="text-red-500 hover:border-red-300 hover:text-red-600"
            onClick={() => { if (confirm(`Delete application from ${volunteer.full_name}?`)) del.mutate(); }}
            disabled={del.isPending}
          >
            <Trash2 className="size-4" /> {del.isPending ? "Deleting…" : "Delete application"}
          </Button>
        </div>
      </DetailSection>
    </div>
  );
}
