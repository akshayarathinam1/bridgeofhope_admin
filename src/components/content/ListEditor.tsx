"use client";

import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { Badge, Button, Card, EmptyState, ErrorState, Spinner } from "@/components/ui/primitives";
import { SortableList } from "@/components/ui/sortable";
import { useAction } from "@/lib/hooks";
import { useReorder } from "@/lib/use-ordered";
import { RecordForm, useRecordForm, type FieldDef, type Values } from "./RecordForm";

type Row = { id: number; display_order?: number; is_active?: boolean; is_published?: boolean };

export interface Resource<T> {
  list: () => Promise<T[]>;
  create: (values: Values) => Promise<T>;
  update: (id: number, values: Values) => Promise<T>;
  remove: (id: number) => Promise<void>;
}

/**
 * Generic editor for a CMS list: optional drag reordering, add/edit modal built from
 * field definitions, delete with confirm.
 */
export function ListEditor<T extends Row>({
  queryKey,
  resource,
  fields,
  noun,
  title,
  subtitle,
  thumbnail,
  sortable = true,
  emptyHint,
}: {
  queryKey: string[];
  resource: Resource<T>;
  fields: FieldDef[];
  noun: string;
  title: (row: T) => ReactNode;
  subtitle?: (row: T) => ReactNode;
  thumbnail?: (row: T) => string | null;
  sortable?: boolean;
  emptyHint?: string;
}) {
  const query = useQuery({ queryKey, queryFn: () => resource.list() });
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);
  const reorder = useReorder(queryKey, resource as unknown as Resource<T & { display_order: number }>);
  const remove = useAction((row: T) => resource.remove(row.id), { invalidate: [queryKey], success: `${noun} deleted.` });

  const hidden = (row: T) => row.is_active === false || row.is_published === false;

  const renderRow = (row: T, handle: ReactNode) => (
    <Card className="flex items-center gap-3 p-3">
      {handle}
      {thumbnail && (
        <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-subtle">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumbnail(row) && <img src={thumbnail(row)!} alt="" className="size-full object-cover" />}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-medium text-ink">
          {title(row)} {hidden(row) && <Badge>Hidden</Badge>}
        </p>
        {subtitle && <p className="truncate text-sm text-muted">{subtitle(row)}</p>}
      </div>
      <Button size="sm" variant="ghost" aria-label="Edit" onClick={() => setEditing(row)} icon={<Pencil className="size-4" />} />
      <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => setDeleting(row)} icon={<Trash2 className="size-4" />} />
    </Card>
  );

  let body: ReactNode;
  if (query.error) body = <Card><ErrorState error={query.error} onRetry={() => query.refetch()} /></Card>;
  else if (!query.data) body = <Card><Spinner /></Card>;
  else if (query.data.length === 0) body = <Card><EmptyState title={`No ${noun.toLowerCase()}s yet`} description={emptyHint} /></Card>;
  else if (sortable)
    body = (
      <SortableList
        items={query.data as (T & { display_order: number })[]}
        onReorder={reorder}
        className="space-y-2"
        render={renderRow}
      />
    );
  else body = <div className="space-y-2">{query.data.map((row) => <div key={row.id}>{renderRow(row, null)}</div>)}</div>;

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>Add {noun.toLowerCase()}</Button>
      </div>
      {body}
      {editing && (
        <EditModal
          key={editing === "new" ? "new" : editing.id}
          record={editing === "new" ? null : editing}
          nextOrder={query.data?.length ?? 0}
          fields={fields}
          noun={noun}
          resource={resource}
          queryKey={queryKey}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${noun.toLowerCase()}?`}
        message="It will be removed from the website. This can't be undone."
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting, { onSuccess: () => setDeleting(null) })}
      />
    </>
  );
}

function EditModal<T extends Row>({
  record,
  nextOrder,
  fields,
  noun,
  resource,
  queryKey,
  onClose,
}: {
  record: T | null;
  nextOrder: number;
  fields: FieldDef[];
  noun: string;
  resource: Resource<T>;
  queryKey: string[];
  onClose: () => void;
}) {
  const form = useRecordForm(fields, record as Values | null);
  const save = useAction(
    (values: Values) => (record ? resource.update(record.id, values) : resource.create({ display_order: nextOrder, ...values })),
    { invalidate: [queryKey], success: record ? `${noun} saved.` : `${noun} added.` },
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const values = form.payload();
    if (!fields.some((f) => f.name === "display_order") && !record) values.display_order = nextOrder;
    save.mutate(values, { onSuccess: onClose });
  }

  return (
    <Modal open onClose={onClose} title={record ? `Edit ${noun.toLowerCase()}` : `Add ${noun.toLowerCase()}`} wide>
      <form onSubmit={onSubmit} className="space-y-5">
        <RecordForm fields={fields} form={form} record={record as Values | null} />
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
