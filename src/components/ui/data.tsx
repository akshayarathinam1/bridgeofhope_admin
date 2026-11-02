"use client";

import { ChevronLeft, ChevronRight, ImagePlus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Spinner, cx } from "./primitives";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

/** Simple table that collapses into stacked cards on narrow screens. */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  loading,
  error,
  onRetry,
  empty = "Nothing here yet.",
}: {
  rows: T[] | undefined;
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: string;
}) {
  if (error) return <Card><ErrorState error={error} onRetry={onRetry} /></Card>;
  if (loading || !rows) return <Card><Spinner /></Card>;
  if (rows.length === 0) return <Card><EmptyState title={empty} /></Card>;

  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="hidden border-b border-line bg-subtle/60 text-left text-xs uppercase tracking-wide text-muted md:table-header-group">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={cx("px-4 py-3 font-medium", c.className)}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cx("block px-4 py-3 md:table-row md:p-0", onRowClick && "cursor-pointer hover:bg-subtle/60")}
            >
              {columns.map((c) => (
                <td key={c.header} className={cx("flex justify-between gap-4 py-1 md:table-cell md:px-4 md:py-3", c.className)}>
                  <span className="text-xs text-muted md:hidden">{c.header}</span>
                  <span className="text-right text-ink md:text-left">{c.cell(row)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function Pagination({ page, count, pageSize = 20, onChange }: { page: number; count: number; pageSize?: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count <= pageSize) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted">
      <span>{count} total · page {page} of {pages}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)} icon={<ChevronLeft className="size-4" />}>Prev</Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next <ChevronRight className="size-4" /></Button>
      </div>
    </div>
  );
}

/** Search box that reports its value after the user pauses typing. */
export function SearchInput({ onSearch, placeholder = "Search…" }: { onSearch: (q: string) => void; placeholder?: string }) {
  const [value, setValue] = useState("");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => onSearch(value.trim()), 350);
    return () => clearTimeout(t);
  }, [value, onSearch]);
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>;
}

/** Image picker with preview of either the chosen file or the current image URL. */
export function ImageUpload({ current, file, onChange, label = "Image" }: { current?: string | null; file: File | null; onChange: (f: File | null) => void; label?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const shown = preview ?? current;

  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-subtle text-sm text-muted hover:border-brand"
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1"><ImagePlus className="size-5" /> Choose image</span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
      {shown && <p className="text-xs text-muted">Click the image to replace it.</p>}
    </div>
  );
}
