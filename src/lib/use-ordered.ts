"use client";

import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { saveOrder } from "@/lib/api/endpoints/content";
import { errorMessage } from "@/lib/hooks";

type Ordered = { id: number; display_order: number };

/** Optimistically reorder a cached list, persist display_order, roll back on failure. */
export function useReorder<T extends Ordered>(
  queryKey: QueryKey,
  resource: { update: (id: number, values: Record<string, unknown>) => Promise<T> },
) {
  const qc = useQueryClient();
  return async (next: T[]) => {
    const previous = qc.getQueryData<T[]>(queryKey);
    qc.setQueryData<T[]>(queryKey, next.map((item, i) => ({ ...item, display_order: i })));
    try {
      await saveOrder(resource, next);
      toast.success("Order saved.");
    } catch (err) {
      qc.setQueryData(queryKey, previous);
      toast.error(errorMessage(err));
    } finally {
      qc.invalidateQueries({ queryKey });
    }
  };
}
