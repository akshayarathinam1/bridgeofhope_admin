"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
import { hasUnsavedChanges, registerUnsavedPrompt } from "@/hooks/use-unsaved-changes";

/**
 * Asks "Leave without saving?" when someone has unsaved edits and clicks a link in the app,
 * or closes a dialog or sheet that holds changes. Reload and tab close use the browser's own prompt.
 */
export function UnsavedChangesGuard() {
  const router = useRouter();
  // Wrapped in an object: useState would call a bare function instead of storing it.
  const [pending, setPending] = useState<{ proceed: () => void } | null>(null);

  useEffect(() => registerUnsavedPrompt((proceed) => setPending({ proceed })), []);

  useEffect(() => {
    // Capture phase, so this runs before next/link's own click handler can navigate.
    const onClick = (event: MouseEvent) => {
      if (!hasUnsavedChanges() || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      event.preventDefault();
      event.stopPropagation();
      setPending({ proceed: () => router.push(url.pathname + url.search + url.hash) });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return (
    <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>You have changes that haven&apos;t been saved. If you leave now, they&apos;ll be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              const next = pending?.proceed;
              setPending(null);
              next?.();
            }}
          >
            Discard changes
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
