"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ContentDialog, useDraft } from "@/components/shared/content-editor";
import { Pagination } from "@/components/shared/data-table";
import { ImageUpload, PHOTO_TYPES } from "@/components/shared/detail";
import { FormField, SwitchField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/overlays";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { contentApi } from "@/lib/api/endpoints/admin";
import { formatDate } from "@/lib/format";
import { fieldErrors, useAction } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { GalleryImage, Program } from "@/types/api";
import { BulkUploadDialog } from "./BulkUploadDialog";

const MAX_PHOTO_MB = 10;

const STATUS = [
  { value: "", label: "All" },
  { value: "true", label: "On the site" },
  { value: "false", label: "Hidden" },
];

export default function GalleryPage() {
  // `program` is a slug: the backend filters on program__slug and the photo's program field is a slug.
  const [filters, setFilters] = useState({ program: "", is_active: "" });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<GalleryImage | "new" | null>(null);
  const [deleting, setDeleting] = useState<GalleryImage | null>(null);
  const query = { program__slug: filters.program, is_active: filters.is_active, page };
  const photos = useQuery({ queryKey: ["content", "gallery", query], queryFn: () => contentApi.gallery.list(query), placeholderData: keepPreviousData });
  const programs = useQuery({ queryKey: ["content", "programs"], queryFn: contentApi.programs.list });
  const programName = (slug: string | null) => programs.data?.find((p) => p.slug === slug)?.name ?? "General";
  const toggleVisible = useAction(
    (photo: GalleryImage) => contentApi.gallery.update(photo.id, { is_active: !photo.is_active }),
    { invalidate: [["content", "gallery"]], success: (p) => (p.is_active ? "Photo is on the website again." : "Photo hidden from the website.") },
  );
  const remove = useAction((photo: GalleryImage) => contentApi.gallery.remove(photo.id), {
    invalidate: [["content", "gallery"]],
    success: "Photo deleted.",
  });
  const update = (values: Partial<typeof filters>) => {
    setFilters((f) => ({ ...f, ...values }));
    setPage(1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Website"
        title="Gallery"
        description="Photos on the website's Gallery page, grouped by program. Only upload photos of people who have agreed to appear on the site."
        actions={<Button onClick={() => setEditing("new")}><ImagePlus /> Upload photos</Button>}
      />
      <Card>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <NativeSelect aria-label="Program" value={filters.program} onChange={(e) => update({ program: e.target.value })} className="sm:w-56">
            <NativeSelectOption value="">All programs</NativeSelectOption>
            {programs.data?.map((p) => <NativeSelectOption key={p.id} value={p.slug}>{p.name}</NativeSelectOption>)}
          </NativeSelect>
          <Tabs value={filters.is_active} onValueChange={(v) => update({ is_active: v })} className="sm:ml-auto">
            <TabsList aria-label="Visibility">
              {STATUS.map((s) => <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        </div>
        <div className="px-5 pb-5 sm:px-6">
          {photos.error ? (
            <ErrorState error={photos.error} onRetry={() => photos.refetch()} />
          ) : !photos.data ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)}</div>
          ) : photos.data.results.length === 0 ? (
            <EmptyState
              icon={<ImagePlus />}
              title={Object.values(filters).some(Boolean) ? "No photos match" : "No photos yet"}
              description={Object.values(filters).some(Boolean) ? "Try another program or show all photos." : "Photos you upload here appear on the website's Gallery page. Upload the first ones to get started."}
              action={<Button variant="outline" onClick={() => setEditing("new")}>Upload photos</Button>}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {photos.data.results.map((photo) => {
                const name = photo.title || "Untitled photo";
                return (
                  <li key={photo.id} className="group overflow-hidden rounded-panel border transition-shadow hover:shadow-lg hover:shadow-navy/5">
                    <button type="button" onClick={() => setEditing(photo)} className="relative block aspect-[4/3] w-full bg-page outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50" aria-label={`Edit ${name}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.image} alt="" className={cn("size-full object-cover", !photo.is_active && "opacity-40 grayscale")} />
                      {!photo.is_active && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-navy/80 px-2 py-0.5 text-[11px] font-medium text-white"><EyeOff className="size-3" aria-hidden /> Hidden</span>
                      )}
                    </button>
                    <div className="flex items-center gap-1 p-3 pr-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-navy">{name}</p>
                        <p className="truncate text-xs text-muted-foreground">{programName(photo.program)} · {formatDate(photo.uploaded_at)}</p>
                      </div>
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${name}`} title="Edit" onClick={() => setEditing(photo)}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={photo.is_active ? `Hide ${name}` : `Show ${name} on the website`}
                        title={photo.is_active ? "Hide from website" : "Show on website"}
                        disabled={toggleVisible.isPending && toggleVisible.variables?.id === photo.id}
                        onClick={() => toggleVisible.mutate(photo)}
                      >
                        {photo.is_active ? <EyeOff /> : <Eye />}
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8 text-danger hover:text-danger" aria-label={`Delete ${name}`} title="Delete" onClick={() => setDeleting(photo)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Pagination page={page} count={photos.data?.count ?? 0} onChange={setPage} />
      </Card>
      {deleting && (
        <ConfirmDialog
          open
          title="Delete this photo?"
          confirmLabel="Delete photo"
          loading={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() =>
            remove.mutate(deleting, {
              onSuccess: () => {
                // Deleting the only photo on a later page would leave it empty: step back one.
                if (page > 1 && photos.data?.results.length === 1) setPage(page - 1);
                setDeleting(null);
              },
            })
          }
          message={
            <>
              &ldquo;{deleting.title || "Untitled photo"}&rdquo; comes off the website and can&apos;t be restored. To take it down
              for now, hide it instead.
            </>
          }
        />
      )}
      {editing === "new" && (
        <BulkUploadDialog
          programs={programs.data ?? []}
          defaultProgram={filters.program}
          maxMB={MAX_PHOTO_MB}
          // New photos sort first (display_order 0, newest first), so jump to page 1 to show them.
          onUploaded={() => setPage(1)}
          onClose={() => setEditing(null)}
        />
      )}
      {editing && editing !== "new" && (
        <PhotoDialog
          key={editing.id}
          photo={editing}
          programs={programs.data ?? []}
          defaultProgram={filters.program}
          // New photos sort first (display_order 0, newest first), so jump to page 1 to show it.
          onUploaded={() => setPage(1)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function PhotoDialog({ photo, programs, defaultProgram, onUploaded, onClose }: { photo: GalleryImage | null; programs: Program[]; defaultProgram: string; onUploaded: () => void; onClose: () => void }) {
  const draft = useDraft({
    title: photo?.title ?? "",
    caption: photo?.caption ?? "",
    program: photo ? photo.program : defaultProgram || null,
    is_active: photo?.is_active ?? true,
  });
  const { values, set } = draft;
  const [consent, setConsent] = useState(!!photo);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const clearError = (field: string) =>
    setErrors((e) => {
      const next = { ...e };
      delete next[field];
      return next;
    });
  const save = useAction(
    () => {
      // category mirrors the program for the public site's filter; "" for general photos.
      const category = values.program ?? "";
      return photo
        ? contentApi.gallery.update(photo.id, { ...draft.changes, ...(draft.changes.program !== undefined ? { category } : {}), ...(draft.file ? { image: draft.file } : {}) })
        : contentApi.gallery.create({ ...values, category, image: draft.file! });
    },
    { invalidate: [["content", "gallery"]], success: photo ? "Photo saved." : "Photo uploaded. It's on the Gallery page now." },
  );
  // Guard instead of `photo!.id`: the React Compiler reads a callback's dependencies during render,
  // so a non-null assertion here crashes the dialog for new uploads, where photo is null.
  const remove = useAction(async () => {
    if (photo) await contentApi.gallery.remove(photo.id);
  }, { invalidate: [["content", "gallery"]], success: "Photo deleted." });

  function submit() {
    const next: Record<string, string> = {};
    if (!photo && !draft.file) next.image = "Choose a photo to upload.";
    if (!consent) next.consent = "Confirm the people in this photo agreed to appear on the website.";
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!draft.dirty) return onClose();
    save.mutate(undefined, {
      onSuccess: () => {
        if (!photo) onUploaded();
        onClose();
      },
      onError: (err) => setErrors(fieldErrors(err)),
    });
  }

  return (
    <ContentDialog
      title={photo ? "Edit photo" : "Upload a photo"}
      description="Shown on the Gallery page under its program."
      dirty={draft.dirty}
      saving={save.isPending}
      submitLabel={photo ? "Save changes" : "Upload"}
      onSubmit={submit}
      onClose={onClose}
      extraActions={photo && <Button type="button" variant="ghost" className="text-danger hover:text-danger" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete</Button>}
    >
      <ImageUpload
        label="Photo"
        preview="photo"
        accept={PHOTO_TYPES}
        maxMB={MAX_PHOTO_MB}
        current={photo?.image}
        file={draft.file}
        onChange={(f) => {
          draft.setFile(f);
          clearError("image");
        }}
        error={errors.image}
        hint={`JPG, PNG or WebP, up to ${MAX_PHOTO_MB} MB. Faces clear and well lit.`}
      />
      <FormField label="Title" error={errors.title}>
        <Input value={values.title} onChange={(e) => set("title", e.target.value)} maxLength={200} placeholder="e.g. Annual day 2026" />
      </FormField>
      <FormField label="Caption" hint="Shown under the photo." error={errors.caption}>
        <Input value={values.caption} onChange={(e) => set("caption", e.target.value)} maxLength={500} />
      </FormField>
      <FormField label="Program" error={errors.program}>
        <NativeSelect value={values.program ?? ""} onChange={(e) => set("program", e.target.value || null)}>
          <NativeSelectOption value="">General (no program)</NativeSelectOption>
          {programs.map((p) => <NativeSelectOption key={p.id} value={p.slug}>{p.name}</NativeSelectOption>)}
        </NativeSelect>
      </FormField>
      <SwitchField label="Show on the website" description="Hide a photo to take it off the site without deleting it." checked={values.is_active} onChange={(v) => set("is_active", v)} />
      {!photo && (
        <div>
          <SwitchField
            label="Consent confirmed"
            description="Everyone recognisable in this photo (or a guardian, for children) agreed to it being published."
            checked={consent}
            onChange={(v) => {
              setConsent(v);
              clearError("consent");
            }}
          />
          {errors.consent && <p role="alert" className="text-sm text-danger">{errors.consent}</p>}
        </div>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this photo?"
        confirmLabel="Delete photo"
        loading={remove.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })}
        message="It comes off the website and can't be restored. To take it down for now, hide it instead."
      />
    </ContentDialog>
  );
}
