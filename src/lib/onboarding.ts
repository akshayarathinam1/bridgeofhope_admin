"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

/**
 * First sign-in welcome checklist state, kept per user in this browser only:
 * whether they closed it, and which steps they've opened from it.
 * Storage can be blocked (private windows, site data cleared), so every access is guarded and
 * a failure just means the checklist shows again.
 */
interface OnboardingState {
  dismissed: boolean;
  /** The guide has been shown once; it isn't shown again on later visits. */
  seen: boolean;
  visited: string[];
}

const EMPTY: OnboardingState = { dismissed: false, seen: false, visited: [] };
const CHANGE = "boh-onboarding-change";
/** Server render and the first client render: storage isn't readable yet, so show nothing. */
const SSR = "\u0000ssr";

const keyFor = (userId: number | string) => `boh_admin_onboarding:${userId}`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse(raw: string | null): OnboardingState {
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as Partial<OnboardingState>;
    return { dismissed: value.dismissed === true, seen: value.seen === true, visited: Array.isArray(value.visited) ? value.visited.filter((v) => typeof v === "string") : [] };
  } catch {
    return EMPTY;
  }
}

function write(key: string, next: OnboardingState) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Storage blocked: the change lasts until reload.
  }
  window.dispatchEvent(new Event(CHANGE));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useOnboarding(userId: number | string | undefined) {
  const key = userId == null ? null : keyFor(userId);
  const raw = useSyncExternalStore(
    subscribe,
    () => (key ? read(key) : SSR),
    () => SSR,
  );
  const ready = raw !== SSR;
  const state = useMemo(() => (ready ? parse(raw) : EMPTY), [raw, ready]);

  // Whether this is the first time the guide is shown. Captured once the saved state is read, so the
  // guide stays up for this visit even after it is marked as seen.
  const [firstView, setFirstView] = useState<boolean | undefined>(undefined);
  if (ready && firstView === undefined) setFirstView(!state.seen);

  const dismiss = useCallback(() => {
    if (key) write(key, { ...parse(read(key)), dismissed: true });
  }, [key]);

  const markSeen = useCallback(() => {
    if (!key) return;
    const current = parse(read(key));
    if (!current.seen) write(key, { ...current, seen: true });
  }, [key]);

  const markVisited = useCallback(
    (step: string) => {
      if (!key) return;
      const current = parse(read(key));
      if (!current.visited.includes(step)) write(key, { ...current, visited: [...current.visited, step] });
    },
    [key],
  );

  return {
    /** False until the browser's saved state has been read; render nothing before then. */
    ready,
    dismissed: state.dismissed,
    /** True only on the first visit that shows the guide. */
    firstView: firstView === true,
    markSeen,
    visited: (step: string) => state.visited.includes(step),
    dismiss,
    markVisited,
  };
}
