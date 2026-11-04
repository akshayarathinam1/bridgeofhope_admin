"use client";

import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { KeyRound, Mail, Pencil, ShieldCheck, UserCog, UserPlus, type LucideIcon } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { DataTable, Pagination } from "@/components/shared/data-table";
import { DetailList } from "@/components/shared/detail";
import { SearchInput } from "@/components/shared/filters";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog, DetailSheet } from "@/components/shared/overlays";
import { PageHeader } from "@/components/shared/page";
import { ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminsApi, type AdminInput } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { formatDate, formatDateTime, initialsOf, timeAgo } from "@/lib/format";
import { confirmDiscard, useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { fieldErrors, useAction } from "@/lib/hooks";
import { ROLES, ROLE_DESCRIPTION, ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { AdminUser, MockEmailPreview, Role } from "@/types/api";

const fullName = (u: AdminUser) => [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username;

/** Card details per role: icon, a short scope line, and the access it grants in a few words. */
const ROLE_META: Record<Role, { icon: LucideIcon; scope: string; access: string }> = {
  superadmin: { icon: ShieldCheck, scope: "Root authority", access: "Unrestricted" },
  admin: { icon: UserCog, scope: "Website", access: "Content, contact messages & donation totals" },
};

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "true", label: "Active" },
  { value: "false", label: "Deactivated" },
];

/** Active but never signed in: the invitation hasn't been used yet. */
const invitePending = (u: AdminUser) => u.is_active && !u.last_login;

export default function AdminsPage() {
  const { user: me } = useSession();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: "", role: "", is_active: "" });
  const [viewing, setViewing] = useState<AdminUser | null>(null);
  const [editing, setEditing] = useState<AdminUser | "new" | null>(null);

  const query = { ...filters, page };
  const list = useQuery({ queryKey: ["admins", query], queryFn: () => adminsApi.list(query), placeholderData: keepPreviousData });
  // Counts for the status filter, within the current search and role.
  const statusCounts = useQueries({
    queries: STATUS_FILTERS.map((s) => {
      const q = { search: filters.search, role: filters.role, is_active: s.value, page: 1 };
      return { queryKey: ["admins", q], queryFn: () => adminsApi.list(q) };
    }),
  });
  const update = (values: Partial<typeof filters>) => {
    setFilters((f) => ({ ...f, ...values }));
    setPage(1);
  };
  const onSearch = useCallback((search: string) => {
    setFilters((f) => ({ ...f, search }));
    setPage(1);
  }, []);
  // Keep the open panel in step with the list after edits.
  const current = viewing && (list.data?.results.find((u) => u.id === viewing.id) ?? viewing);

  return (
    <>
      <PageHeader
        eyebrow="Governance & security"
        title="Users and roles"
        description="Who can sign in to this dashboard, what role each person holds, and whether their account is active."
        actions={<Button onClick={() => setEditing("new")}><UserPlus /> Add administrator</Button>}
      />

      <RoleCards selected={filters.role} onSelect={(role) => update({ role: filters.role === role ? "" : role })} />

      <Card className="mt-6">
        <div className="flex flex-col gap-3 px-5 py-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex-1 sm:[&>div]:w-full">
            <SearchInput onSearch={onSearch} label="Search administrators" placeholder="Search by name, username or email" />
          </div>
          <Tabs value={filters.is_active} onValueChange={(v) => update({ is_active: v })}>
            <TabsList aria-label="Account status">
              {STATUS_FILTERS.map((s, i) => (
                <TabsTrigger key={s.value} value={s.value}>
                  {s.label}
                  {statusCounts[i].data && <span className="tabular-nums opacity-70">({statusCounts[i].data.count})</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <NativeSelect aria-label="Role" value={filters.role} onChange={(e) => update({ role: e.target.value })} className="lg:w-44">
            <NativeSelectOption value="">All roles</NativeSelectOption>
            {ROLES.map((r) => <NativeSelectOption key={r} value={r}>{ROLE_LABEL[r]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <DataTable
          rows={list.data?.results}
          loading={list.isLoading}
          error={list.error}
          onRetry={() => list.refetch()}
          rowKey={(u) => u.id}
          onRowClick={setViewing}
          rowLabel={(u) => `Open ${fullName(u)}`}
          empty={
            Object.values(filters).some(Boolean)
              ? { title: "No administrators match", description: "Try another role, status or search." }
              : { title: "No administrators yet", action: <Button onClick={() => setEditing("new")}>Add administrator</Button> }
          }
          columns={[
            {
              header: "Administrator",
              primary: true,
              cell: (u) => (
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      !u.is_active ? "bg-page text-grey" : invitePending(u) ? "bg-orange-soft text-orange" : "bg-navy-soft text-navy",
                    )}
                    aria-hidden
                  >
                    {initialsOf(fullName(u))}
                  </span>
                  <span className="leading-tight">
                    <span className="flex items-center gap-1.5">
                      <span className={cn("font-semibold", !u.is_active && "text-muted-foreground line-through")}>{fullName(u)}</span>
                      {u.id === me?.id && <span className="rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-semibold text-white">You</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">@{u.username}</span>
                  </span>
                </span>
              ),
            },
            { header: "Email", cell: (u) => <span className="font-mono text-[12.5px] text-muted-foreground">{u.email}</span>, className: "hidden lg:table-cell" },
            { header: "Role", cell: (u) => <RolePill role={u.role} /> },
            { header: "Status", primary: true, cell: (u) => <AccountStatus admin={u} /> },
            {
              header: "Activity",
              cell: (u) => (
                <span className="leading-tight">
                  <span className={cn("block text-[13px]", invitePending(u) ? "font-medium text-orange-dark" : "text-navy")}>
                    {u.last_login ? `Signed in ${timeAgo(u.last_login)}` : "Never signed in"}
                  </span>
                  <span className="text-xs text-muted-foreground">Joined {formatDate(u.date_joined, "MMM yyyy")}</span>
                </span>
              ),
            },
            {
              header: "",
              hideOnMobile: true,
              cell: (u) => (
                <Button variant="ghost" size="icon" aria-label={`Edit ${fullName(u)}`} onClick={(e) => { e.stopPropagation(); setEditing(u); }}>
                  <Pencil />
                </Button>
              ),
            },
          ]}
        />
        <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />
      </Card>

      {current && <AdminPanel admin={current} isSelf={current.id === me?.id} onEdit={() => setEditing(current)} onClose={() => setViewing(null)} />}
      {editing && (
        <AdminForm
          key={editing === "new" ? "new" : editing.id}
          admin={editing === "new" ? null : editing}
          isSelf={editing !== "new" && editing.id === me?.id}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

/** One card per role with how many active accounts hold it; clicking filters the table. */
function RoleCards({ selected, onSelect }: { selected: string; onSelect: (role: Role) => void }) {
  const counts = useQueries({
    queries: ROLES.map((role) => {
      const q = { search: "", role, is_active: "true", page: 1 };
      return { queryKey: ["admins", q], queryFn: () => adminsApi.list(q) };
    }),
  });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {ROLES.map((role, i) => {
        const meta = ROLE_META[role];
        const active = selected === role;
        const count = counts[i].data?.count;
        return (
          <button
            key={role}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(role)}
            className={cn(
              "flex flex-col rounded-panel bg-surface p-5 text-left shadow-card transition-shadow hover:shadow-lg hover:shadow-navy/5",
              active && "ring-2 ring-orange",
            )}
          >
            <span className="flex w-full items-start gap-3">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-control", role === "superadmin" ? "bg-navy text-white" : "bg-navy-soft text-navy")} aria-hidden>
                <meta.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-navy">{ROLE_LABEL[role]}</span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{meta.scope}</span>
              </span>
              <span className="shrink-0 rounded-full bg-page px-2 py-0.5 text-xs font-medium text-navy tabular-nums">{count ?? "–"} active</span>
            </span>
            <span className="mt-4 flex-1 text-[13px] leading-relaxed text-muted-foreground">{ROLE_DESCRIPTION[role]}</span>
            <span className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-xs font-medium text-navy">
              <ShieldCheck className={cn("size-3.5", role === "superadmin" ? "text-orange" : "text-grey")} aria-hidden />
              {meta.access}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RolePill({ role }: { role: Role }) {
  return role === "superadmin" ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-white">
      <span className="size-1.5 rounded-full bg-orange" aria-hidden /> {ROLE_LABEL[role]}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-page px-2.5 py-1 text-xs font-medium text-navy">
      <span className="size-1.5 rounded-full bg-navy/50" aria-hidden /> {ROLE_LABEL[role]}
    </span>
  );
}

function AccountStatus({ admin }: { admin: AdminUser }) {
  if (!admin.is_active) return <ToneBadge tone="neutral">Deactivated</ToneBadge>;
  if (invitePending(admin)) return <ToneBadge tone="pending">Invite pending</ToneBadge>;
  return <ToneBadge tone="success">Active</ToneBadge>;
}

/** Sample data mode sends no email, so offer the link the email would have carried. */
function offerPreviewLink({ preview_url }: MockEmailPreview) {
  if (!preview_url) return;
  toast.info("Sample data mode: no email was sent.", {
    description: "Open the link the email would have contained.",
    action: { label: "Open link", onClick: () => window.open(preview_url, "_blank", "noopener") },
    duration: 15_000,
  });
}

function AdminPanel({ admin, isSelf, onEdit, onClose }: { admin: AdminUser; isSelf: boolean; onEdit: () => void; onClose: () => void }) {
  const [confirm, setConfirm] = useState<"status" | "reset" | "invite" | null>(null);
  const setActive = useAction(() => adminsApi.setActive(admin.id, !admin.is_active), { invalidate: [["admins"], ["notifications"]], success: (r) => r.message });
  const reset = useAction(() => adminsApi.sendPasswordReset(admin.id), { success: (r) => r.message });
  const resendInvite = useAction(() => adminsApi.resendInvite(admin.id), { success: (r) => r.message });
  const done = () => setConfirm(null);
  const pending = invitePending(admin);

  return (
    <DetailSheet
      open
      onClose={onClose}
      title={fullName(admin)}
      subtitle={ROLE_LABEL[admin.role]}
      footer={
        <>
          {!isSelf && (
            <Button variant={admin.is_active ? "destructive" : "outline"} onClick={() => setConfirm("status")} className="sm:mr-auto">
              {admin.is_active ? "Deactivate" : "Activate"}
            </Button>
          )}
          {pending ? (
            <Button variant="outline" onClick={() => setConfirm("invite")}><Mail /> Resend invitation</Button>
          ) : (
            admin.is_active && <Button variant="outline" onClick={() => setConfirm("reset")}><KeyRound /> Send password reset</Button>
          )}
          <Button onClick={onEdit}>Edit details</Button>
        </>
      }
    >
      <div className="space-y-6">
        <DetailList
          items={[
            { label: "Username", value: admin.username },
            { label: "Email", value: admin.email },
            { label: "Status", value: <AccountStatus admin={admin} /> },
            { label: "Role", value: ROLE_LABEL[admin.role] },
            { label: "What this role can do", value: ROLE_DESCRIPTION[admin.role], wide: true },
            { label: "Created", value: formatDateTime(admin.date_joined) },
            { label: "Last sign-in", value: admin.last_login ? timeAgo(admin.last_login) : "Never signed in" },
          ]}
        />
        {pending && (
          <p className="rounded-control bg-orange-soft px-3 py-2 text-[13px] leading-relaxed text-orange-dark">
            {admin.first_name || admin.username} hasn&apos;t accepted their invitation yet. Invitation links expire after 3 days; resend one if it was lost or has expired.
          </p>
        )}
        {isSelf && <p className="text-[13px] text-muted-foreground">This is your account. Another Super Admin has to change your role or deactivate it.</p>}
      </div>

      <ConfirmDialog
        open={confirm === "status"}
        title={admin.is_active ? `Deactivate ${fullName(admin)}?` : `Activate ${fullName(admin)}?`}
        danger={admin.is_active}
        confirmLabel={admin.is_active ? "Deactivate" : "Activate"}
        loading={setActive.isPending}
        onClose={done}
        onConfirm={() => setActive.mutate(undefined, { onSuccess: done })}
        message={admin.is_active ? "They'll be signed out everywhere and won't be able to sign in until an admin activates them again." : "They'll be able to sign in again with their existing password."}
      />
      <ConfirmDialog
        open={confirm === "reset"}
        title="Send a password reset link?"
        danger={false}
        confirmLabel="Send link"
        loading={reset.isPending}
        onClose={done}
        onConfirm={() => reset.mutate(undefined, { onSuccess: (r) => { done(); offerPreviewLink(r); } })}
        message={`We'll email ${admin.email} a link to choose a new password. It works once and expires after an hour. Their current password keeps working until they use it.`}
      />
      <ConfirmDialog
        open={confirm === "invite"}
        title="Resend the invitation?"
        danger={false}
        confirmLabel="Resend invitation"
        loading={resendInvite.isPending}
        onClose={done}
        onConfirm={() => resendInvite.mutate(undefined, { onSuccess: (r) => { done(); offerPreviewLink(r); } })}
        message={`We'll email ${admin.email} a new link to set their password. It expires after 3 days, and any earlier invitation link stops working.`}
      />
    </DetailSheet>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AdminForm({ admin, isSelf, onClose }: { admin: AdminUser | null; isSelf: boolean; onClose: () => void }) {
  const [form, setForm] = useState<AdminInput>({
    first_name: admin?.first_name ?? "",
    last_name: admin?.last_name ?? "",
    username: admin?.username ?? "",
    email: admin?.email ?? "",
    role: admin?.role ?? "admin",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AdminInput>(k: K, v: AdminInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty =
    form.first_name !== (admin?.first_name ?? "") ||
    form.last_name !== (admin?.last_name ?? "") ||
    form.username !== (admin?.username ?? "") ||
    form.email !== (admin?.email ?? "") ||
    form.role !== (admin?.role ?? "admin");
  useUnsavedChanges(dirty);
  const close = () => confirmDiscard(dirty, onClose);
  const save = useAction(
    () => (admin ? adminsApi.update(admin.id, { first_name: form.first_name, last_name: form.last_name, email: form.email, role: form.role }) : adminsApi.create(form)),
    { invalidate: [["admins"], ["notifications"]], success: (r) => ("message" in r && typeof r.message === "string" ? r.message : "Details saved.") },
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.first_name.trim()) next.first_name = "Enter a first name.";
    if (!admin && !/^[a-zA-Z0-9_.-]{3,}$/.test(form.username)) next.username = "Use at least 3 letters, numbers, dots, dashes or underscores.";
    if (!EMAIL.test(form.email)) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate(undefined, {
      onSuccess: (r) => {
        onClose();
        if (!admin) offerPreviewLink(r as MockEmailPreview);
      },
      onError: (err) => setErrors(fieldErrors(err)),
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{admin ? `Edit ${fullName(admin)}` : "Add admin"}</DialogTitle>
          <DialogDescription className="sr-only">{admin ? "Change this administrator's details and role." : "Invite a new administrator by email."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="First name" required error={errors.first_name}>
              <Input value={form.first_name} onChange={(e) => set("first_name", e.target.value)} autoComplete="off" />
            </FormField>
            <FormField label="Last name" error={errors.last_name}>
              <Input value={form.last_name} onChange={(e) => set("last_name", e.target.value)} autoComplete="off" />
            </FormField>
          </div>
          <FormField label="Username" required={!admin} error={errors.username} hint={admin ? "Usernames can't be changed." : "Shown in the dashboard. It can't be changed later."}>
            <Input value={form.username} disabled={!!admin} onChange={(e) => set("username", e.target.value.trim())} autoComplete="off" placeholder="e.g. priya.s" />
          </FormField>
          <FormField label="Email" required error={errors.email} hint={admin ? "Used to sign in, along with the emailed code." : "Used to sign in. We'll send an invitation here so they can set their own password."}>
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="off" placeholder="name@bridgeofhope.org" />
          </FormField>
          <FormField label="Role" required error={errors.role} hint={isSelf ? "You can't change your own role." : ROLE_DESCRIPTION[form.role]}>
            <NativeSelect value={form.role} disabled={isSelf} onChange={(e) => set("role", e.target.value as Role)}>
              {ROLES.map((r) => <NativeSelectOption key={r} value={r}>{ROLE_LABEL[r]}</NativeSelectOption>)}
            </NativeSelect>
          </FormField>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending && <Spinner />} {admin ? "Save changes" : "Send invitation"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
