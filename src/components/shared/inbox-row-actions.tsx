"use client";

import { CircleDot, Eye, Mail, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/overlays";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAction } from "@/lib/hooks";
import type { EnquiryStatus } from "@/types/api";

const STATUSES: [EnquiryStatus, string][] = [["new", "New"], ["in_progress", "In progress"], ["resolved", "Resolved"]];

interface InboxItem {
  id: number;
  full_name: string;
  email: string;
  status: EnquiryStatus;
}

/**
 * Row actions for the Contact Enquiries and Volunteers tables: view, reply by email, change
 * status, delete. Clicks don't reach the row, so they don't also open the detail panel.
 */
export function InboxRowActions({
  item,
  kind,
  replySubject,
  onView,
  update,
  remove,
  invalidate,
}: {
  item: InboxItem;
  /** "enquiry" or "application", used in labels and messages. */
  kind: string;
  replySubject: string;
  onView: () => void;
  update: (id: number, values: { status: EnquiryStatus }) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
  /** Query keys to refresh after a change, e.g. [["enquiries"]]. */
  invalidate: (readonly unknown[])[];
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const setStatus = useAction((status: EnquiryStatus) => update(item.id, { status }), {
    invalidate,
    success: "Status updated.",
  });
  const del = useAction(() => remove(item.id), { invalidate, success: `${capitalise(kind)} deleted.` });
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    // Stop clicks and key presses here from opening the row's detail panel.
    <div className="flex items-center justify-end gap-0.5" onClick={stop} onKeyDown={stop}>
      <IconAction label={`View ${kind} from ${item.full_name}`} tip="View" onClick={onView}>
        <Eye />
      </IconAction>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8 hover:bg-orange-soft hover:text-orange-dark" asChild>
            <a href={`mailto:${item.email}?subject=${encodeURIComponent(replySubject)}`} aria-label={`Reply to ${item.full_name} by email`}>
              <Mail />
            </a>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Reply by email</TooltipContent>
      </Tooltip>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8 hover:bg-orange-soft hover:text-orange-dark" aria-label={`Change status of ${kind} from ${item.full_name}`} disabled={setStatus.isPending}>
                <CircleDot />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Change status</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuLabel>Status</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={item.status} onValueChange={(v) => v !== item.status && setStatus.mutate(v as EnquiryStatus)}>
            {STATUSES.map(([value, label]) => (
              <DropdownMenuRadioItem key={value} value={value}>{label}</DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <IconAction label={`Delete ${kind} from ${item.full_name}`} tip="Delete" danger onClick={() => setConfirmDelete(true)}>
        <Trash2 />
      </IconAction>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete this ${kind}?`}
        confirmLabel={`Delete ${kind}`}
        loading={del.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => del.mutate(undefined, { onSuccess: () => setConfirmDelete(false) })}
        message={`The ${kind} from ${item.full_name} is removed and can't be restored. To keep it but mark it done, set its status to Resolved instead.`}
      />
    </div>
  );
}

function IconAction({ label, tip, danger, onClick, children }: { label: string; tip: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          onClick={onClick}
          className={danger ? "size-8 text-danger hover:bg-danger-soft hover:text-danger" : "size-8 hover:bg-orange-soft hover:text-orange-dark"}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
