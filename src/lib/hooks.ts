"use client";

import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.detail;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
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
    onError: (err) => toast.error(errorMessage(err)),
  });
}
