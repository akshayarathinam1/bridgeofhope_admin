"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, LayoutGrid, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { ContentDialog, VisibilityBadge, requireFields, useDraft } from "@/components/shared/content-editor";
import { ImageUpload, PHOTO_TYPES } from "@/components/shared/detail";
import { FormField, SwitchField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/overlays";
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

/** "Child & Orphan Care" → "child-orphan-care": the program's web address on the public site. */
const slugify = (name: string) =>
  name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The program areas shown on the website: add, edit, reorder, hide or delete them. Deleting keeps
 * the program's donation campaign and donations (the campaign is just unlinked).
 */
export default function ProgramsPage() {
  const programs = useQuery({ queryKey: KEY, queryFn: contentApi.programs.list });
  const [editing, setEditing] = useState<Program | "new" | null>(null);
  const [deleting, setDeleting] = useState<Program | null>(null);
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
        description="The program areas on the website's Programs pages. Add a program, change the words and photo for each, hide or delete one, or change the order they appear in."
        actions={<Button onClick={() => setEditing("new")} disabled={!rows}><Plus /> Add program</Button>}
      />
      <Card className="divide-y divide-line">
        {programs.error ? (
          <ErrorState error={programs.error} onRetry={() => programs.refetch()} />
        ) : !rows ? (
          Array.from({ length: 5 }, (_, i) => <div key={i} className="p-5"><Skeleton className="h-16 w-full" /></div>)
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid />}
            title="No programs yet"
            description="Programs are the causes shown on the website's Programs page and offered on the Donate page. Add the first one to get started."
            action={<Button onClick={() => setEditing("new")}><Plus /> Add program</Button>}
          />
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
                <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} title={`Delete ${p.name}`} className="text-danger hover:text-danger" onClick={() => setDeleting(p)}><Trash2 /></Button>
              </div>
            </div>
          ))
        )}
      </Card>
      {editing && (
        <ProgramDialog
          key={editing === "new" ? "new" : editing.id}
          program={editing === "new" ? null : editing}
          nextOrder={Math.max(0, ...(rows ?? []).map((p) => p.display_order)) + 1}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && <DeleteProgramDialog key={deleting.id} program={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}

/** Edits a program, or adds one when `program` is null. */
function ProgramDialog({ program, nextOrder, onClose }: { program: Program | null; nextOrder: number; onClose: () => void }) {
  const isNew = !program;
  const draft = useDraft({
    name: program?.name ?? "",
    slug: program?.slug ?? "",
    tagline: program?.tagline ?? "",
    description: program?.description ?? "",
    icon: program?.icon ?? "",
    is_active: program?.is_active ?? true,
  });
  const { values, set } = draft;
  // A new program's address follows its name until someone edits the address by hand.
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useAction(
    () => {
      const cover = draft.file ? { cover_image: draft.file } : {};
      // An existing program's address has no field (links and donations point at it), so it never changes.
      if (program) return contentApi.programs.update(program.id, { ...draft.changes, ...cover });
      return contentApi.programs.create({ ...values, display_order: nextOrder, ...cover });
    },
    {
      invalidate: [KEY],
      success: isNew
        ? `${values.name} added. It's on the website's Programs page now.`
        : `${values.name} saved. The website shows the change straight away.`,
    },
  );

  function setName(name: string) {
    set("name", name);
    if (isNew && !slugTouched) set("slug", slugify(name));
  }

  function submit() {
    const next = requireFields(values, { name: "a name", description: "a description", ...(isNew ? { slug: "a web address" } : {}) });
    if (isNew && values.slug && !SLUG_RE.test(values.slug)) next.slug = "Use lowercase letters, numbers and single hyphens, like child-care.";
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!isNew && !draft.dirty) return onClose();
    save.mutate(undefined, { onSuccess: onClose, onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <ContentDialog
      title={program ? `Edit ${program.name}` : "Add program"}
      description="Shown on the website's Programs page, with its own page at the address below."
      dirty={draft.dirty}
      saving={save.isPending}
      submitLabel={isNew ? "Add program" : undefined}
      onSubmit={submit}
      onClose={onClose}
      extraActions={
        program && (
          <Button type="button" variant="ghost" className="text-danger hover:text-danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 /> Delete
          </Button>
        )
      }
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
        <FormField label="Name" required error={errors.name}>
          <Input value={values.name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus={isNew} />
        </FormField>
        <FormField label="Icon" hint="An emoji" error={errors.icon}>
          <Input value={values.icon} onChange={(e) => set("icon", e.target.value)} maxLength={4} />
        </FormField>
      </div>
      {isNew ? (
        <FormField label="Web address" required hint={`Its page will be /programs/${values.slug || "your-program"}. You can't change this later.`} error={errors.slug}>
          <Input
            value={values.slug}
            onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase()); }}
            maxLength={50}
            className="font-mono"
          />
        </FormField>
      ) : null}
      <FormField label="Tagline" hint="One line under the name." error={errors.tagline}>
        <Input value={values.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={300} />
      </FormField>
      <FormField label="Description" required error={errors.description}>
        <Textarea rows={5} value={values.description} onChange={(e) => set("description", e.target.value)} />
      </FormField>
      <ImageUpload label="Cover photo" preview="photo" accept={PHOTO_TYPES} maxMB={10} current={program?.cover_image ?? null} file={draft.file} onChange={draft.setFile} hint="A wide photo works best, at least 1200 px across." />
      <SwitchField label="Show on the website" description="Hidden programs keep their donations; they just aren't listed." checked={values.is_active} onChange={(v) => set("is_active", v)} />
      {program && confirmDelete && <DeleteProgramDialog program={program} onClose={() => setConfirmDelete(false)} onDeleted={onClose} />}
    </ContentDialog>
  );
}

/** Asks for the program's name, then deletes it. Used by the row's delete icon and the editor. */
function DeleteProgramDialog({ program, onClose, onDeleted }: { program: Program; onClose: () => void; onDeleted?: () => void }) {
  const remove = useAction(() => contentApi.programs.remove(program.id), {
    invalidate: [KEY],
    success: `${program.name} deleted. It's off the website now.`,
  });
  return (
    <ConfirmDialog
      open
      title={`Delete ${program.name}?`}
      confirmLabel="Delete program"
      typeToConfirm={program.name}
      loading={remove.isPending}
      onClose={onClose}
      onConfirm={() => remove.mutate(undefined, { onSuccess: () => { onClose(); onDeleted?.(); } })}
      message={
        <>
          Its page at <span className="font-mono">/programs/{program.slug}</span> and its stats are removed from the website
          and can&apos;t be restored. Its donation campaign, past donations and gallery photos are kept. To take it down for
          now, turn off &ldquo;Show on the website&rdquo; instead.
        </>
      }
    />
  );
}
