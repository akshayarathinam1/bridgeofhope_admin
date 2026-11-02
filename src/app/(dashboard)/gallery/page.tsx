"use client";

import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { FilterBar } from "@/components/ui/data";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Select, Spinner, Toggle } from "@/components/ui/primitives";
import { SortableList } from "@/components/ui/sortable";
import { galleryApi, programsApi } from "@/lib/api/endpoints/content";
import { errorMessage, useAction } from "@/lib/hooks";
import { useReorder } from "@/lib/use-ordered";
import type { GalleryImage, Program } from "@/types/api";

const KEY = ["gallery"];

export default function GalleryPage() {
  const gallery = useQuery({ queryKey: KEY, queryFn: () => galleryApi.list() });
  const programs = useQuery({ queryKey: ["programs"], queryFn: () => programsApi.list() });
  const [programFilter, setProgramFilter] = useState("");
  const [uploading, setUploading] = useState<File[] | null>(null);
  const [editing, setEditing] = useState<GalleryImage | null>(null);
  const [deleting, setDeleting] = useState<GalleryImage | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reorder = useReorder<GalleryImage>(KEY, galleryApi);
  const toggle = useAction((img: GalleryImage) => galleryApi.update(img.id, { is_active: !img.is_active }), {
    invalidate: [KEY],
    success: (img) => (img.is_active ? "Photo is visible on the site." : "Photo hidden from the site."),
  });
  const remove = useAction((img: GalleryImage) => galleryApi.remove(img.id), { invalidate: [KEY], success: "Photo deleted." });

  const items = useMemo(
    () => (gallery.data ?? []).filter((g) => !programFilter || (g.program ?? "") === programFilter),
    [gallery.data, programFilter],
  );
  const programName = (slug: string | null) => programs.data?.find((p) => p.slug === slug)?.name;

  return (
    <>
      <PageHeader
        title="Gallery"
        description="Photos shown on the website gallery. Drag to change the order."
        actions={
          <>
            <Button icon={<Upload className="size-4" />} onClick={() => fileRef.current?.click()}>Upload photos</Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length) setUploading(files);
                e.target.value = "";
              }}
            />
          </>
        }
      />

      <FilterBar>
        <Select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} className="sm:w-56">
          <option value="">All programs</option>
          {programs.data?.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
        </Select>
        {programFilter && <span className="text-xs text-muted">Reordering is turned off while filtered.</span>}
      </FilterBar>

      {gallery.error ? (
        <Card><ErrorState error={gallery.error} onRetry={() => gallery.refetch()} /></Card>
      ) : !gallery.data ? (
        <Card><Spinner /></Card>
      ) : items.length === 0 ? (
        <Card><EmptyState title="No photos yet" description="Upload photos from programs and events to show them on the site." /></Card>
      ) : (
        <SortableList
          items={items}
          onReorder={programFilter ? () => toast.info("Clear the filter to reorder.") : reorder}
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
          render={(img, handle) => (
            <Card className="overflow-hidden">
              <div className="relative aspect-square bg-subtle">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.image} alt={img.title} className={`size-full object-cover ${img.is_active ? "" : "opacity-40"}`} />
                {!img.is_active && <span className="absolute left-2 top-2"><Badge>Hidden</Badge></span>}
              </div>
              <div className="flex items-center gap-1 p-2">
                {handle}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{img.title || "Untitled"}</p>
                  <p className="truncate text-xs text-muted">{programName(img.program) ?? (img.category || "No program")}</p>
                </div>
                <IconButton label={img.is_active ? "Hide" : "Show"} onClick={() => toggle.mutate(img)}>
                  {img.is_active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </IconButton>
                <IconButton label="Edit" onClick={() => setEditing(img)}><Pencil className="size-4" /></IconButton>
                <IconButton label="Delete" onClick={() => setDeleting(img)}><Trash2 className="size-4" /></IconButton>
              </div>
            </Card>
          )}
        />
      )}

      {uploading && (
        <UploadModal files={uploading} programs={programs.data ?? []} startOrder={gallery.data?.length ?? 0} onClose={() => setUploading(null)} />
      )}
      {editing && <EditModal key={editing.id} image={editing} programs={programs.data ?? []} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        title="Delete photo?"
        message="It will be removed from the website gallery. This can't be undone."
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting, { onSuccess: () => setDeleting(null) })}
      />
    </>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded p-1.5 text-muted hover:bg-subtle hover:text-ink">
      {children}
    </button>
  );
}

function ProgramSelect({ value, onChange, programs }: { value: string; onChange: (v: string) => void; programs: Program[] }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">No program</option>
      {programs.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
    </Select>
  );
}

/** Uploads files one at a time so a single failure doesn't lose the rest. */
function UploadModal({ files, programs, startOrder, onClose }: { files: File[]; programs: Program[]; startOrder: number; onClose: () => void }) {
  const [program, setProgram] = useState("");
  const [category, setCategory] = useState("");
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const upload = useAction(async () => {
    setBusy(true);
    let failed = 0;
    for (const [i, file] of files.entries()) {
      try {
        await galleryApi.create({
          image: file,
          title: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
          program: program || null,
          category,
          display_order: startOrder + i,
        });
      } catch (err) {
        failed++;
        toast.error(`${file.name}: ${errorMessage(err)}`);
      }
      setDone(i + 1);
    }
    setBusy(false);
    return files.length - failed;
  }, { invalidate: [KEY], success: (n) => `${n} photo${n === 1 ? "" : "s"} uploaded.` });

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title={`Upload ${files.length} photo${files.length === 1 ? "" : "s"}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button loading={busy} onClick={() => upload.mutate(undefined, { onSuccess: onClose })}>
            {busy ? `Uploading ${done}/${files.length}` : "Upload"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ul className="max-h-32 space-y-1 overflow-y-auto text-sm text-muted">
          {files.map((f) => <li key={f.name} className="truncate">{f.name}</li>)}
        </ul>
        <Field label="Program"><ProgramSelect value={program} onChange={setProgram} programs={programs} /></Field>
        <Field label="Category" hint="Optional, e.g. events or health camp.">
          <Input value={category} onChange={(e) => setCategory(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function EditModal({ image, programs, onClose }: { image: GalleryImage; programs: Program[]; onClose: () => void }) {
  const [form, setForm] = useState({
    title: image.title,
    caption: image.caption,
    program: image.program ?? "",
    category: image.category,
    is_active: image.is_active,
  });
  const save = useAction(() => galleryApi.update(image.id, { ...form, program: form.program || null }), {
    invalidate: [KEY],
    success: "Photo updated.",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit photo"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.image} alt="" className="aspect-video w-full rounded-lg object-cover" />
        <Field label="Title"><Input value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Caption"><Input value={form.caption} onChange={(e) => set("caption", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Program"><ProgramSelect value={form.program} onChange={(v) => set("program", v)} programs={programs} /></Field>
          <Field label="Category"><Input value={form.category} onChange={(e) => set("category", e.target.value)} /></Field>
        </div>
        <Toggle checked={form.is_active} onChange={(v) => set("is_active", v)} label="Show on website" />
      </div>
    </Modal>
  );
}
