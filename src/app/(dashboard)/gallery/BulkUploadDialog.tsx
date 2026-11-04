"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ImagePlus, Loader2, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { ContentDialog } from "@/components/shared/content-editor";
import { PHOTO_TYPES } from "@/components/shared/detail";
import { FormField, SwitchField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { contentApi } from "@/lib/api/endpoints/admin";
import { errorMessage } from "@/lib/hooks";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { cn } from "@/lib/utils";
import type { Program } from "@/types/api";

/** Photos per batch: each is its own upload, and the dialog lists them all. */
const MAX_FILES = 20;

type Status = "ready" | "uploading" | "done" | "failed";
interface Item {
  id: string;
  file: File;
  preview: string;
  title: string;
  status: Status;
  error?: string;
}

const TYPE_NAMES = "JPG, PNG or WebP";

/** Upload several gallery photos at once. Program, caption, visibility and consent apply to all. */
export function BulkUploadDialog({
  programs,
  defaultProgram,
  maxMB,
  onUploaded,
  onClose,
}: {
  programs: Program[];
  defaultProgram: string;
  maxMB: number;
  onUploaded: () => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [program, setProgram] = useState<string>(defaultProgram);
  const [caption, setCaption] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const pending = items.filter((i) => i.status !== "done");
  const dirty = pending.length > 0;
  useUnsavedChanges(dirty);

  // Preview URLs made for chosen files; freed when a photo is removed or the dialog closes.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const problems: string[] = [];
    const room = MAX_FILES - items.filter((i) => i.status !== "done").length;
    const accepted: Item[] = [];
    for (const file of files) {
      if (!PHOTO_TYPES.includes(file.type)) problems.push(`${file.name}: not a ${TYPE_NAMES} file.`);
      else if (file.size > maxMB * 1024 * 1024) problems.push(`${file.name}: ${(file.size / 1024 / 1024).toFixed(1)} MB, over ${maxMB} MB.`);
      else if (accepted.length >= room) problems.push(`${file.name}: up to ${MAX_FILES} photos at a time.`);
      else {
        const preview = URL.createObjectURL(file);
        previews.current.add(preview);
        accepted.push({ id: crypto.randomUUID(), file, preview, title: "", status: "ready" });
      }
    }
    setRejected(problems);
    if (accepted.length) {
      setItems((current) => [...current, ...accepted]);
      setErrors((e) => ({ ...e, files: "" }));
    }
  }

  function removeItem(id: string) {
    setItems((current) => {
      const item = current.find((i) => i.id === id);
      if (item) {
        URL.revokeObjectURL(item.preview);
        previews.current.delete(item.preview);
      }
      return current.filter((i) => i.id !== id);
    });
  }

  const patch = (id: string, values: Partial<Item>) => setItems((current) => current.map((i) => (i.id === id ? { ...i, ...values } : i)));

  async function submit() {
    const next: Record<string, string> = {};
    if (pending.length === 0) next.files = "Add at least one photo.";
    if (!consent) next.consent = "Confirm the people in these photos agreed to appear on the website.";
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setBusy(true);
    let uploaded = 0;
    // One at a time, so a slow connection isn't flooded and each photo reports its own result.
    for (const item of pending) {
      patch(item.id, { status: "uploading", error: undefined });
      try {
        await contentApi.gallery.create({
          image: item.file,
          title: item.title.trim(),
          caption: caption.trim(),
          program: program || null,
          // category mirrors the program for the public site's filter; "" for general photos.
          category: program,
          is_active: isActive,
        });
        patch(item.id, { status: "done" });
        uploaded++;
      } catch (err) {
        patch(item.id, { status: "failed", error: errorMessage(err) });
      }
    }
    setBusy(false);
    if (uploaded) {
      qc.invalidateQueries({ queryKey: ["content", "gallery"] });
      onUploaded();
    }
    const failed = pending.length - uploaded;
    if (failed === 0) {
      toast.success(`${uploaded} photo${uploaded === 1 ? "" : "s"} uploaded. ${uploaded === 1 ? "It's" : "They're"} on the Gallery page now.`);
      onClose();
    } else {
      toast.error(
        uploaded
          ? `${uploaded} uploaded, ${failed} didn't. Check the ones marked below and try again.`
          : `None of the photos uploaded. Check the messages below and try again.`,
      );
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (!busy && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  }

  const count = pending.length;
  return (
    <ContentDialog
      title="Upload photos"
      description="Add one or more photos to the Gallery page. The program, caption and visibility apply to all of them."
      dirty={dirty && !busy}
      saving={busy}
      submitLabel={count > 1 ? `Upload ${count} photos` : "Upload"}
      onSubmit={() => void submit()}
      onClose={onClose}
    >
      <div>
        <div
          onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-center gap-2 rounded-panel border-2 border-dashed px-4 py-6 text-center transition-colors",
            dragging ? "border-orange bg-orange/5" : "border-line",
            errors.files && "border-danger",
          )}
        >
          <ImagePlus className="size-6 text-muted-foreground" aria-hidden />
          <p className="text-sm text-navy">Drag photos here, or</p>
          {/* type="button": this sits inside a form, and a bare <button> would submit it. */}
          <Button type="button" size="sm" variant="outline" disabled={busy || count >= MAX_FILES} onClick={() => inputRef.current?.click()}>
            Choose photos
          </Button>
          <p className="text-xs text-muted-foreground">{TYPE_NAMES}, up to {maxMB} MB each, {MAX_FILES} at a time.</p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={PHOTO_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose photos"
            onChange={(e) => {
              if (e.target.files?.length) addFiles(e.target.files);
              e.target.value = ""; // so choosing the same file again still fires
            }}
          />
        </div>
        {errors.files && <p role="alert" className="mt-1.5 text-sm text-danger">{errors.files}</p>}
        {rejected.length > 0 && (
          <ul role="alert" className="mt-2 space-y-0.5 text-sm text-danger">
            {rejected.map((r) => <li key={r}>Skipped {r}</li>)}
          </ul>
        )}
      </div>

      {items.length > 0 && (
        <ul className="grid gap-3" aria-label="Photos to upload">
          {items.map((item) => (
            <li key={item.id} className={cn("flex items-center gap-3 rounded-control border p-2", item.status === "failed" && "border-danger/50 bg-danger/5")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.preview} alt="" className="h-14 w-20 shrink-0 rounded-control object-cover" />
              <div className="min-w-0 flex-1">
                <Input
                  value={item.title}
                  onChange={(e) => patch(item.id, { title: e.target.value })}
                  maxLength={200}
                  placeholder="Title (optional)"
                  aria-label={`Title for ${item.file.name}`}
                  disabled={busy || item.status === "done"}
                  className="h-8"
                />
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {item.status === "failed" ? <span className="text-danger">{item.error}</span> : item.file.name}
                </p>
              </div>
              <span className="shrink-0" aria-live="polite">
                {item.status === "uploading" && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Uploading" />}
                {item.status === "done" && <CheckCircle2 className="size-4 text-success" aria-label="Uploaded" />}
                {item.status === "failed" && <TriangleAlert className="size-4 text-danger" aria-label="Failed" />}
              </span>
              {item.status !== "done" && (
                <Button type="button" variant="ghost" size="icon" disabled={busy} aria-label={`Remove ${item.file.name}`} onClick={() => removeItem(item.id)}>
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <FormField label="Program">
        <NativeSelect value={program} onChange={(e) => setProgram(e.target.value)} disabled={busy}>
          <NativeSelectOption value="">General (no program)</NativeSelectOption>
          {programs.map((p) => <NativeSelectOption key={p.id} value={p.slug}>{p.name}</NativeSelectOption>)}
        </NativeSelect>
      </FormField>
      <FormField label="Caption" hint="Shown under each photo. Leave empty for none.">
        <Input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={500} disabled={busy} />
      </FormField>
      <SwitchField label="Show on the website" description="Hide them to upload now and publish later." checked={isActive} onChange={setIsActive} />
      <div>
        <SwitchField
          label="Consent confirmed"
          description="Everyone recognisable in these photos (or a guardian, for children) agreed to them being published."
          checked={consent}
          onChange={(v) => {
            setConsent(v);
            setErrors((e) => ({ ...e, consent: "" }));
          }}
        />
        {errors.consent && <p role="alert" className="text-sm text-danger">{errors.consent}</p>}
      </div>
    </ContentDialog>
  );
}
