"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A titled block inside a detail sheet. */
export function DetailSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label/value pairs for detail sheets. */
export function DetailList({ items }: { items: { label: string; value: ReactNode; wide?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-control bg-page/70 p-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className={cn("min-w-0", item.wide && "sm:col-span-2")}>
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-0.5 break-words text-sm text-navy">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const TYPE_NAME: Record<string, string> = { "image/png": "PNG", "image/jpeg": "JPG", "image/webp": "WebP", "image/svg+xml": "SVG" };

/** Website photos. Pillow (the backend's ImageField) reads these; iPhone HEIC it doesn't, so it's left out. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Image picker previewing either the chosen file or the current image URL. Checks type and size
 * before handing the file over, since `accept` only filters the picker and can be bypassed.
 * `preview="photo"` shows a wide cropped preview instead of the small square used for logos.
 */
export function ImageUpload({
  current,
  file,
  onChange,
  label,
  hint,
  error,
  accept = ["image/png", "image/jpeg", "image/svg+xml"],
  maxMB = 5,
  preview = "logo",
}: {
  current?: string | null;
  file: File | null;
  onChange: (f: File | null) => void;
  label: string;
  hint?: string;
  error?: string;
  accept?: string[];
  maxMB?: number;
  preview?: "logo" | "photo";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);
  const shown = previewUrl ?? current;
  const message = problem ?? error;

  function pick(chosen: File | undefined) {
    if (!chosen) return;
    if (!accept.includes(chosen.type)) {
      const names = accept.map((t) => TYPE_NAME[t] ?? t);
      setProblem(`Use a ${names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0]} image.`);
      return;
    }
    if (chosen.size > maxMB * 1024 * 1024) {
      setProblem(`That image is ${(chosen.size / 1024 / 1024).toFixed(1)} MB. Use one under ${maxMB} MB.`);
      return;
    }
    setProblem(null);
    onChange(chosen);
  }

  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-medium text-navy">{label}</p>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center overflow-hidden border bg-page text-grey",
            preview === "photo" ? "aspect-[4/3] w-40 rounded-control" : "size-20 rounded-panel",
            message && "border-danger",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown ? <img src={shown} alt={`${file ? "Chosen" : "Current"} ${label.toLowerCase()}`} className={cn("size-full", preview === "photo" ? "object-cover" : "object-contain")} /> : <ImagePlus className="size-6" aria-hidden />}
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap gap-2">
            {/* type="button": this sits inside forms, and a bare <button> would submit them. */}
            <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>{shown ? "Replace" : "Choose image"}</Button>
            {file && <Button type="button" size="sm" variant="ghost" onClick={() => { setProblem(null); onChange(null); }}>Undo</Button>}
          </div>
          {file && <p className="truncate text-xs text-navy">{file.name}</p>}
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept.join(",")}
        hidden
        aria-label={label}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          // Clear it so choosing the same file again (after Undo) still fires a change.
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Avatar initials and name; anonymous donors are shown in italics, monthly ones flagged. */
export function DonorCell({ name, anonymous, monthly }: { name: string; anonymous: boolean; monthly?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar aria-hidden className="after:hidden">
        <AvatarFallback className="bg-navy-soft text-[11px] font-semibold text-navy">{anonymous ? "?" : initialsOf(name)}</AvatarFallback>
      </Avatar>
      <span className="leading-tight">
        <span className={cn("block font-medium", anonymous && "italic text-muted-foreground")}>{name}</span>
        {monthly && <span className="text-[10.5px] font-semibold uppercase tracking-wide text-orange">Monthly</span>}
      </span>
    </span>
  );
}
