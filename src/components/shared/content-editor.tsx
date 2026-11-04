"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { confirmDiscard, useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { ToneBadge } from "./status-badge";

/**
 * Local copy of a record being edited, plus the image file chosen for it (if any).
 * `changes` holds only the fields that differ, so a save PATCHes just those.
 */
export function useDraft<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const set = <K extends keyof T>(key: K, value: T[K]) => setValues((v) => ({ ...v, [key]: value }));
  const changes = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== initial[k])) as Partial<T>;
  const dirty = Object.keys(changes).length > 0 || !!file;
  useUnsavedChanges(dirty);
  return { values, set, file, setFile, changes, dirty };
}

/** Modal form for one content record. Closing with edits asks first. */
export function ContentDialog({
  title,
  description,
  dirty,
  saving,
  submitLabel = "Save changes",
  onSubmit,
  onClose,
  extraActions,
  children,
}: {
  title: string;
  description: string;
  dirty: boolean;
  saving: boolean;
  submitLabel?: string;
  onSubmit: () => void;
  onClose: () => void;
  /** Left-aligned footer actions, e.g. Delete. */
  extraActions?: ReactNode;
  children: ReactNode;
}) {
  const close = () => confirmDiscard(dirty, onClose);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {children}
          <DialogFooter className="mt-2 sm:justify-between">
            <div>{extraActions}</div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={close}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving && <Spinner />} {submitLabel}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Whether a record shows on the public website. */
export function VisibilityBadge({ active }: { active: boolean }) {
  return active ? <ToneBadge tone="success">On the site</ToneBadge> : <ToneBadge tone="neutral">Hidden</ToneBadge>;
}

/** Required-field check for content forms; returns field → message for the blanks. */
export function requireFields<T extends Record<string, unknown>>(values: T, labels: Partial<Record<keyof T, string>>) {
  const errors: Record<string, string> = {};
  for (const [key, label] of Object.entries(labels)) if (!String(values[key] ?? "").trim()) errors[key] = `Enter ${label}.`;
  return errors;
}
