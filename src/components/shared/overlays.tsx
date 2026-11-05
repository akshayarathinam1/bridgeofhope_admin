"use client";

import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { confirmDiscard } from "@/hooks/use-unsaved-changes";
import { FormField } from "./form-field";

/**
 * Detail view that slides in from the right with a navy header; full screen on phones.
 * With `dirty`, closing it (Escape, the overlay, the close button) asks before discarding edits.
 */
export function DetailSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  dirty = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  dirty?: boolean;
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && confirmDiscard(dirty, onClose)}>
      <SheetContent showCloseButton={false} className="gap-0 border-0">
        <SheetHeader className="flex-row items-start justify-between gap-3 bg-navy px-6 py-5 text-white">
          <div className="min-w-0">
            <SheetTitle className="truncate text-lg font-semibold text-white">{title}</SheetTitle>
            {subtitle ? (
              <SheetDescription asChild className="mt-0.5 text-[13px] text-white/60">
                <div>{subtitle}</div>
              </SheetDescription>
            ) : (
              <SheetDescription className="sr-only">Details for {title}</SheetDescription>
            )}
          </div>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label="Close" className="text-white/70 hover:bg-white/10 hover:text-white">
              <X className="size-5" />
            </Button>
          </SheetClose>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <SheetFooter className="mt-0 flex-row flex-wrap justify-end border-t bg-page/50 px-6 py-3.5">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

/** Confirmation for destructive or money-moving actions. Optionally require typing a word. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = true,
  typeToConfirm,
  loading,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  typeToConfirm?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** Extra options shown under the message, e.g. a "notify them" switch. */
  children?: ReactNode;
}) {
  const [typed, setTyped] = useState("");
  const close = () => {
    setTyped("");
    onClose();
  };
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild className="text-sm text-navy">
            <div>{message}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {typeToConfirm && (
          <FormField label={`Type ${typeToConfirm} to confirm`}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </FormField>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          {/* A plain button, not AlertDialogAction, so the dialog stays open while the request runs. */}
          <Button variant={danger ? "destructive" : "default"} disabled={loading || (!!typeToConfirm && typed !== typeToConfirm)} onClick={onConfirm}>
            {loading && <Spinner aria-hidden role={undefined} />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
