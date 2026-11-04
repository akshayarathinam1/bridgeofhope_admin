"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil } from "lucide-react";
import { useState } from "react";
import { ContentDialog, VisibilityBadge, requireFields, useDraft } from "@/components/shared/content-editor";
import { ImageUpload, PHOTO_TYPES } from "@/components/shared/detail";
import { FormField, SwitchField } from "@/components/shared/form-field";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { contentApi } from "@/lib/api/endpoints/admin";
import { fieldErrors, useAction } from "@/lib/hooks";
import type { Program } from "@/types/api";

const KEY = ["content", "programs"];

/** The five program areas shown on the website. Donations name one as their cause, so areas are edited, not added or deleted. */
export default function ProgramsPage() {
  const programs = useQuery({ queryKey: KEY, queryFn: contentApi.programs.list });
  const [editing, setEditing] = useState<Program | null>(null);
  const rows = programs.data;
  // Swap display_order with the neighbour; two small PATCHes keep the backend's ordering field the source of truth.
  const move = useAction(async ({ a, b }: { a: Program; b: Program }) => {
    await contentApi.programs.update(a.id, { display_order: b.display_order });
    await contentApi.programs.update(b.id, { display_order: a.display_order });
  }, { invalidate: [KEY], success: "Order saved." });

  return (
    <>
      <PageHeader
        eyebrow="Website"
        title="Programs"
        description="The program areas on the website's Programs pages. Change the words and photo for each, hide one, or change the order they appear in."
      />
      <Card className="divide-y divide-line">
        {programs.error ? (
          <ErrorState error={programs.error} onRetry={() => programs.refetch()} />
        ) : !rows ? (
          Array.from({ length: 5 }, (_, i) => <div key={i} className="p-5"><Skeleton className="h-16 w-full" /></div>)
        ) : rows.length === 0 ? (
          <EmptyState title="No programs yet" description="Programs are set up by the developers along with donation causes." />
        ) : (
          rows.map((p, i) => (
            <div key={p.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:px-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.cover_image ? <img src={p.cover_image} alt="" className="h-20 w-32 shrink-0 rounded-control object-cover" /> : <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-control bg-page text-2xl" aria-hidden>{p.icon}</div>}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-navy">{p.icon && <span aria-hidden className="mr-1.5">{p.icon}</span>}{p.name}</h2>
                  <VisibilityBadge active={p.is_active} />
                </div>
                <p className="mt-1 text-[13px] text-muted-foreground">{p.tagline || "No tagline yet."}</p>
                <p className="mt-1 font-mono text-xs text-grey">/programs/{p.slug}</p>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label={`Move ${p.name} up`} disabled={i === 0 || move.isPending} onClick={() => move.mutate({ a: p, b: rows[i - 1] })}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" aria-label={`Move ${p.name} down`} disabled={i === rows.length - 1 || move.isPending} onClick={() => move.mutate({ a: p, b: rows[i + 1] })}><ArrowDown /></Button>
                <Button variant="outline" onClick={() => setEditing(p)}><Pencil /> Edit</Button>
              </div>
            </div>
          ))
        )}
      </Card>
      {editing && <ProgramDialog key={editing.id} program={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ProgramDialog({ program, onClose }: { program: Program; onClose: () => void }) {
  const draft = useDraft({ name: program.name, tagline: program.tagline, description: program.description, icon: program.icon, is_active: program.is_active });
  const { values, set } = draft;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(
    () => contentApi.programs.update(program.id, { ...draft.changes, ...(draft.file ? { cover_image: draft.file } : {}) }),
    { invalidate: [KEY], success: `${values.name} saved. The website shows the change straight away.` },
  );

  function submit() {
    const next = requireFields(values, { name: "a name", description: "a description" });
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!draft.dirty) return onClose();
    save.mutate(undefined, { onSuccess: onClose, onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <ContentDialog title={`Edit ${program.name}`} description="Shown on the Programs page and the home page's program cards." dirty={draft.dirty} saving={save.isPending} onSubmit={submit} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
        <FormField label="Name" required error={errors.name}>
          <Input value={values.name} onChange={(e) => set("name", e.target.value)} />
        </FormField>
        <FormField label="Icon" hint="An emoji" error={errors.icon}>
          <Input value={values.icon} onChange={(e) => set("icon", e.target.value)} maxLength={4} />
        </FormField>
      </div>
      <FormField label="Tagline" hint="One line under the name." error={errors.tagline}>
        <Input value={values.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={300} />
      </FormField>
      <FormField label="Description" required error={errors.description}>
        <Textarea rows={5} value={values.description} onChange={(e) => set("description", e.target.value)} />
      </FormField>
      <ImageUpload label="Cover photo" preview="photo" accept={PHOTO_TYPES} maxMB={10} current={program.cover_image} file={draft.file} onChange={draft.setFile} hint="A wide photo works best, at least 1200 px across." />
      <SwitchField label="Show on the website" description="Hidden programs keep their donations; they just aren't listed." checked={values.is_active} onChange={(v) => set("is_active", v)} />
    </ContentDialog>
  );
}
