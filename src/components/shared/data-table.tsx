"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState } from "./page";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: "right";
  /** Shown as the title line of the row on phones; other columns become label/value pairs. */
  primary?: boolean;
  /** Left out of the phone layout (e.g. an actions column whose job the row tap does). */
  hideOnMobile?: boolean;
}

/**
 * Compact table on tablets and up (scrolls sideways if it must); on phones each row becomes
 * a tappable record with its primary column as the title.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  rowLabel,
  rowClassName,
  selectedKey,
  loading,
  error,
  onRetry,
  empty,
}: {
  rows: T[] | undefined;
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  /** Row shown as selected (tinted, with an orange edge), e.g. the one open beside the table. */
  selectedKey?: string | number | null;
  /** Accessible name for the row's open action, e.g. "Open donation from Meera Iyer". */
  rowLabel?: (row: T) => string;
  /** Extra classes for a row, e.g. a tint for rows that need attention. */
  rowClassName?: (row: T) => string | undefined;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode };
}) {
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading || !rows) return <TableSkeleton columns={columns.length} />;
  if (rows.length === 0) return <EmptyState {...empty} />;

  const primary = columns.filter((c) => c.primary);
  const rest = columns.filter((c) => !c.primary && !c.hideOnMobile);
  const open = (row: T) => onRowClick?.(row);

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="border-0 bg-page/70 hover:bg-page/70">
              {columns.map((c, i) => (
                <TableHead key={`${i}-${c.header}`} scope="col" className={cn("h-auto px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground first:pl-6 last:pr-6", c.align === "right" && "text-right", c.className)}>
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={rowKey(row)}
                onClick={onRowClick ? () => open(row) : undefined}
                aria-selected={selectedKey != null ? selectedKey === rowKey(row) : undefined}
                className={cn(
                  "border-t border-b-0 hover:bg-transparent",
                  onRowClick && "cursor-pointer hover:bg-page/60",
                  rowClassName?.(row),
                  selectedKey === rowKey(row) && "bg-orange-soft/40 hover:bg-orange-soft/40 [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-orange)]",
                )}
              >
                {columns.map((c, i) => (
                  <TableCell key={`${i}-${c.header}`} className={cn("h-14 px-4 py-2 text-navy first:pl-6 last:pr-6", c.align === "right" && "text-right tabular-nums", c.className)}>
                    {i === 0 && onRowClick ? (
                      // The first cell carries a real button so rows open from the keyboard too.
                      <button type="button" onClick={(e) => { e.stopPropagation(); open(row); }} aria-label={rowLabel?.(row)} className="rounded-sm text-left outline-none hover:underline focus-visible:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                        {c.cell(row)}
                      </button>
                    ) : (
                      c.cell(row)
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {rows.map((row) => {
          const body = (
            <>
              <div className="flex items-start justify-between gap-3 font-medium text-navy">
                {primary.map((c, i) => <div key={`${i}-${c.header}`} className={c.align === "right" ? "text-right tabular-nums" : ""}>{c.cell(row)}</div>)}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
                {rest.map((c, i) => (
                  <div key={`${i}-${c.header}`} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{c.header}</dt>
                    <dd className="truncate text-navy">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </>
          );
          return (
            <li key={rowKey(row)}>
              {onRowClick ? (
                <button type="button" onClick={() => open(row)} aria-label={rowLabel?.(row)} className="block w-full px-4 py-3.5 text-left active:bg-page">
                  {body}
                </button>
              ) : (
                <div className="px-4 py-3.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function TableSkeleton({ columns }: { columns: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-border">
      {Array.from({ length: 6 }, (_, r) => (
        <div key={r} className="flex h-12 items-center gap-6 px-5">
          {Array.from({ length: Math.min(columns, 5) }, (_, c) => <Skeleton key={c} className={cn("h-3", c === 0 ? "w-40" : "w-20")} />)}
        </div>
      ))}
    </div>
  );
}

export function Pagination({ page, count, pageSize = 20, onChange }: { page: number; count: number; pageSize?: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, count);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t px-6 py-3.5 text-[13px] text-muted-foreground">
      <span>
        Showing <span className="font-medium tabular-nums text-navy">{first}–{last}</span> of <span className="font-medium tabular-nums text-navy">{count.toLocaleString("en-IN")}</span>
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
            <ChevronLeft />
            <span className="sr-only sm:not-sr-only">Previous</span>
          </Button>
          <span className="hidden items-center gap-1 sm:flex">
            {pageList(page, pages).map((p, i) =>
              p === null ? (
                <span key={`gap-${i}`} className="px-1 text-grey" aria-hidden>…</span>
              ) : (
                <Button
                  key={p}
                  size="sm"
                  variant={p === page ? "navy" : "ghost"}
                  onClick={() => onChange(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  className="min-w-8 px-2 tabular-nums"
                >
                  {p}
                </Button>
              ),
            )}
          </span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
            <span className="sr-only sm:not-sr-only">Next</span>
            <ChevronRight />
          </Button>
        </div>
      )}
    </nav>
  );
}

/** First, last, and the pages around the current one; null marks a gap. */
function pageList(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? [null, p] : [p]));
}
