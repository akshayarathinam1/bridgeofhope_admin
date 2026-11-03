"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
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

/** Image picker previewing either the chosen file or the current image URL. */
export function ImageUpload({ current, file, onChange, label, hint }: { current?: string | null; file: File | null; onChange: (f: File | null) => void; label: string; hint?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const shown = preview ?? current;

  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-medium text-navy">{label}</p>
      <div className="flex items-center gap-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-panel border bg-page text-grey">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shown ? <img src={shown} alt="Current logo" className="size-full object-contain" /> : <ImagePlus className="size-6" aria-hidden />}
        </div>
        <div className="space-y-1">
          <Button size="sm" variant="outline" onClick={() => inputRef.current?.click()}>{shown ? "Replace" : "Upload"}</Button>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden aria-label={label} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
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
