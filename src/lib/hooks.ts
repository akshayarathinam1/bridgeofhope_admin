"use client";

import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.detail;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

// Keys in an error body that aren't form fields: a 401/403/404/405 carries only `detail`,
// and a form-wide problem comes as `non_field_errors`. Those go in the toast instead.
const NOT_FIELDS = new Set(["detail", "message", "success", "non_field_errors"]);

/** Field-level messages from a 400 response, keyed by field name, for inline errors. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError)) return {};
  const out: Record<string, string> = {};
  for (const [field, value] of Object.entries(err.errors)) {
    if (NOT_FIELDS.has(field)) continue;
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === "string") out[field] = first;
  }
  return out;
}

/**
 * Error toast that stays until dismissed, so a failure isn't missed while looking elsewhere.
 * Success toasts close on their own (the Toaster's default duration).
 */
export const showError = (err: unknown) => toast.error(errorMessage(err), { duration: Infinity });

/** Keep a list page's open record in the URL (?open=id), so links can point straight at it. */
export function useOpenParam() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = params.get("open");
  const set = (id: string | number | null) => router.replace(id == null ? pathname : `${pathname}?open=${id}`, { scroll: false });
  return [value, set] as const;
}

/** Whether the browser thinks it's online. True during server render. */
export function useOnline() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange);
      window.addEventListener("offline", onChange);
      return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

/** Whether a CSS media query matches, e.g. "(min-width: 1280px)". False during server render. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Mutation that toasts on success/failure and refreshes the given queries. */
export function useAction<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  { invalidate = [], success }: { invalidate?: QueryKey[]; success?: string | ((r: TResult) => string) } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      invalidate.forEach((queryKey) => qc.invalidateQueries({ queryKey }));
      const msg = typeof success === "function" ? success(result) : success;
      if (msg) toast.success(msg);
    },
    // Field errors are shown beside their fields; the toast only points at them.
    onError: (err) => (Object.keys(fieldErrors(err)).length ? toast.error("Check the highlighted fields.") : showError(err)),
  });
}
