"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DataTable, ImageUpload, Pagination } from "@/components/ui/data";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { Badge, Button, Field, Input, PageHeader, Select, StatusBadge, Textarea, Toggle } from "@/components/ui/primitives";
import { campaignsApi } from "@/lib/api/endpoints/admin";
import { programsApi } from "@/lib/api/endpoints/content";
import { formatDate, formatINR, slugify } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { Campaign, PresetAmount } from "@/types/api";

export default function CampaignsPage() {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Campaign | "new" | null>(null);
  const list = useQuery({ queryKey: ["campaigns", { page }], queryFn: () => campaignsApi.list({ page }), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Donation causes shown on the donate page, with goals and suggested amounts."
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>New campaign</Button>}
      />
      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(c) => c.id}
        onRowClick={setEditing}
        empty="No campaigns yet."
        columns={[
          { header: "Campaign", cell: (c) => <span className="flex items-center gap-2">{c.name}{c.is_featured && <Badge tone="amber">Featured</Badge>}</span> },
          {
            header: "Progress",
            cell: (c) => (
              <div className="w-40">
                <div className="h-1.5 overflow-hidden rounded-full bg-subtle">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, c.progress_percent)}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted">{formatINR(c.raised_inr)} of {formatINR(c.goal_inr)}</p>
              </div>
            ),
          },
          { header: "Donors", cell: (c) => c.donor_count },
          { header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
          { header: "Ends", cell: (c) => formatDate(c.ends_at) },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />
      {editing && <CampaignModal key={editing === "new" ? "new" : editing.id} campaign={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CampaignModal({ campaign, onClose }: { campaign: Campaign | null; onClose: () => void }) {
  const programs = useQuery({ queryKey: ["programs"], queryFn: () => programsApi.list() });
  const [form, setForm] = useState({
    name: campaign?.name ?? "",
    slug: campaign?.slug ?? "",
    tagline: campaign?.tagline ?? "",
    description: campaign?.description ?? "",
    program: campaign?.program ?? "",
    icon: campaign?.icon ?? "",
    goal_inr: campaign?.goal_inr ?? 100000,
    status: campaign?.status ?? "active",
    is_featured: campaign?.is_featured ?? false,
    allow_custom_amount: campaign?.allow_custom_amount ?? true,
    ends_at: campaign?.ends_at?.slice(0, 10) ?? "",
  });
  const [presets, setPresets] = useState<PresetAmount[]>(campaign?.preset_amounts ?? []);
  const [cover, setCover] = useState<File | null>(null);
  const [deleting, setDeleting] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useAction(
    async () => {
      const values = {
        ...form,
        program: form.program || null,
        ends_at: form.ends_at ? new Date(`${form.ends_at}T23:59:59`).toISOString() : null,
        preset_amounts: presets.filter((p) => p.amount_inr > 0).map(({ amount_inr, label, is_default }) => ({ amount_inr, label, is_default })),
      };
      const saved = campaign ? await campaignsApi.update(campaign.id, values) : await campaignsApi.create(values);
      return cover ? campaignsApi.uploadCover(saved.id, cover) : saved;
    },
    { invalidate: [["campaigns"], ["dashboard"]], success: campaign ? "Campaign saved." : "Campaign created." },
  );
  const remove = useAction(() => campaignsApi.remove(campaign!.id), { invalidate: [["campaigns"]], success: "Campaign deleted." });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }

  return (
    <Modal open onClose={onClose} title={campaign ? campaign.name : "New campaign"} wide>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input
              required
              value={form.name}
              onChange={(e) => {
                set("name", e.target.value);
                if (!campaign) set("slug", slugify(e.target.value));
              }}
            />
          </Field>
          <Field label="URL slug"><Input required pattern="[a-z0-9-]+" value={form.slug} onChange={(e) => set("slug", e.target.value)} /></Field>
          <Field label="Tagline" className="sm:col-span-2"><Input value={form.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea required rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
          <Field label="Goal (₹)"><Input type="number" min={1} required value={form.goal_inr} onChange={(e) => set("goal_inr", Number(e.target.value))} /></Field>
          <Field label="Program">
            <Select value={form.program} onChange={(e) => set("program", e.target.value)}>
              <option value="">None</option>
              {programs.data?.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as Campaign["status"])}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
          <Field label="Ends on" hint="Optional."><Input type="date" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} /></Field>
          <Field label="Icon" hint="Emoji or icon name."><Input value={form.icon} onChange={(e) => set("icon", e.target.value)} /></Field>
          <div className="flex flex-col justify-end gap-3">
            <Toggle checked={form.is_featured} onChange={(v) => set("is_featured", v)} label="Featured on donate page" />
            <Toggle checked={form.allow_custom_amount} onChange={(v) => set("allow_custom_amount", v)} label="Allow any amount" />
          </div>
          <div className="sm:col-span-2">
            <ImageUpload label="Cover image" current={campaign?.cover_image} file={cover} onChange={setCover} />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-ink">Suggested amounts</span>
            <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setPresets((p) => [...p, { amount_inr: 0, label: "", is_default: p.length === 0 }])}>Add</Button>
          </div>
          <div className="space-y-2">
            {presets.length === 0 && <p className="text-sm text-muted">None. Donors type their own amount.</p>}
            {presets.map((p, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input type="number" min={1} placeholder="₹" aria-label="Amount" value={p.amount_inr || ""} className="w-28" onChange={(e) => setPresets((all) => all.map((x, j) => (j === i ? { ...x, amount_inr: Number(e.target.value) } : x)))} />
                <Input placeholder="e.g. Feeds a child for a month" aria-label="Label" value={p.label} onChange={(e) => setPresets((all) => all.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <label className="flex shrink-0 items-center gap-1 text-xs text-muted">
                  <input type="radio" name="default-preset" checked={p.is_default} onChange={() => setPresets((all) => all.map((x, j) => ({ ...x, is_default: j === i })))} />
                  Default
                </label>
                <Button size="sm" variant="ghost" aria-label="Remove amount" icon={<Trash2 className="size-4" />} onClick={() => setPresets((all) => all.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line pt-4">
          {campaign ? <Button variant="ghost" className="text-danger" onClick={() => setDeleting(true)}>Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Save</Button>
          </div>
        </div>
      </form>
      <ConfirmDialog
        open={deleting}
        title="Delete campaign?"
        message="Campaigns that already have donations can't be deleted; archive them instead."
        confirmLabel="Delete"
        loading={remove.isPending}
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })}
      />
    </Modal>
  );
}
