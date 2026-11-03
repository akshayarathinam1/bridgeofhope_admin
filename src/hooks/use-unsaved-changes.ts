"use client";

import { useEffect } from "react";

/*
 * Unsaved-changes tracking. Forms report whether they hold edits; navigation asks before
 * throwing them away. The confirmation itself is drawn by <UnsavedChangesGuard> in the Shell,
 * which registers itself as the prompt.
 */

const dirtyForms = new Set<symbol>();
let prompt: ((proceed: () => void) => void) | null = null;

/** Marks the calling form as holding edits while `dirty` is true. Also warns on reload or tab close. */
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const id = Symbol("unsaved form");
    dirtyForms.add(id);
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      dirtyForms.delete(id);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [dirty]);
}

export const hasUnsavedChanges = () => dirtyForms.size > 0;

/** Runs `proceed` straight away when nothing is unsaved, otherwise once the person agrees to leave. */
export function leaveUnsaved(proceed: () => void) {
  if (!hasUnsavedChanges() || !prompt) return proceed();
  prompt(proceed);
}

/** Asks before discarding edits the caller knows about (closing a dialog or sheet with changes). */
export function confirmDiscard(dirty: boolean, proceed: () => void) {
  if (!dirty || !prompt) return proceed();
  prompt(proceed);
}

/** Lets the guard component draw the confirmation. Returns the cleanup. */
export function registerUnsavedPrompt(fn: (proceed: () => void) => void) {
  prompt = fn;
  return () => {
    if (prompt === fn) prompt = null;
  };
}
