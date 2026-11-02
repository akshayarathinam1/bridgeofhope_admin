"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DataTable, FilterBar, Pagination, SearchInput } from "@/components/ui/data";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { Badge, Button, Field, Input, PageHeader, PreviewBadge, Select } from "@/components/ui/primitives";
import { usersApi, type UserInput } from "@/lib/api/endpoints/admin";
import { useSession } from "@/lib/auth/session";
import { timeAgo } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { AdminUser, Role } from "@/types/api";

export default function UsersPage() {
  const { user: me } = useSession();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AdminUser | "new" | null>(null);
  const [toggling, setToggling] = useState<AdminUser | null>(null);

  const query = { page, search };
  const list = useQuery({ queryKey: ["users", query], queryFn: () => usersApi.list(query), placeholderData: keepPreviousData });
  const setActive = useAction((u: AdminUser) => usersApi.setActive(u.id, !u.is_active), {
    invalidate: [["users"]],
    success: (r) => r.message || "User updated.",
  });

  return (
    <>
      <PageHeader
        title="Users and roles"
        description="Staff can edit website content and read messages. Superadmins also manage money, users and settings."
        actions={<Button icon={<UserPlus className="size-4" />} onClick={() => setEditing("new")}>Add user</Button>}
      />
      <FilterBar>
        <SearchInput onSearch={(q) => { setSearch(q); setPage(1); }} placeholder="Name, username, email" />
      </FilterBar>
      <DataTable
        rows={list.data?.results}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        rowKey={(u) => u.id}
        onRowClick={setEditing}
        columns={[
          { header: "Name", cell: (u) => <div><p>{[u.first_name, u.last_name].filter(Boolean).join(" ") || u.username}{u.id === me?.id && <span className="ml-1 text-xs text-muted">(you)</span>}</p><p className="text-xs text-muted">{u.email || u.username}</p></div> },
          { header: "Role", cell: (u) => <Badge tone={u.role === "superadmin" ? "amber" : "blue"}>{u.role === "superadmin" ? "Superadmin" : "Staff"}</Badge> },
          { header: "Status", cell: (u) => <Badge tone={u.is_active ? "green" : "gray"}>{u.is_active ? "Active" : "Deactivated"}</Badge> },
          { header: "Last sign-in", cell: (u) => timeAgo(u.last_login) },
          {
            header: "",
            className: "md:text-right",
            cell: (u) =>
              u.id === me?.id ? null : (
                <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setToggling(u); }}>
                  {u.is_active ? "Deactivate" : "Activate"}
                </Button>
              ),
          },
        ]}
      />
      <Pagination page={page} count={list.data?.count ?? 0} onChange={setPage} />

      {editing && <UserModal key={editing === "new" ? "new" : editing.id} user={editing === "new" ? null : editing} isSelf={editing !== "new" && editing.id === me?.id} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!toggling}
        title={toggling?.is_active ? "Deactivate user?" : "Activate user?"}
        danger={!!toggling?.is_active}
        confirmLabel={toggling?.is_active ? "Deactivate" : "Activate"}
        loading={setActive.isPending}
        onClose={() => setToggling(null)}
        onConfirm={() => toggling && setActive.mutate(toggling, { onSuccess: () => setToggling(null) })}
        message={toggling?.is_active ? `${toggling.username} will be signed out and won't be able to sign in.` : `${toggling?.username} will be able to sign in again.`}
      />
    </>
  );
}

function UserModal({ user, isSelf, onClose }: { user: AdminUser | null; isSelf: boolean; onClose: () => void }) {
  const [form, setForm] = useState<UserInput>({
    username: user?.username ?? "",
    email: user?.email ?? "",
    first_name: user?.first_name ?? "",
    last_name: user?.last_name ?? "",
    role: user?.role ?? "admin",
    password: "",
  });
  const set = <K extends keyof UserInput>(k: K, v: UserInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const save = useAction(
    () => {
      const values = { ...form, password: form.password || undefined };
      return user ? usersApi.update(user.id, values) : usersApi.create(values);
    },
    { invalidate: [["users"]], success: user ? "User saved." : "User added." },
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }

  return (
    <Modal open onClose={onClose} title={user ? `Edit ${user.username}` : "Add user"}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><Input value={form.first_name} onChange={(e) => set("first_name", e.target.value)} /></Field>
          <Field label="Last name"><Input value={form.last_name} onChange={(e) => set("last_name", e.target.value)} /></Field>
          <Field label="Username"><Input required value={form.username} autoComplete="off" onChange={(e) => set("username", e.target.value)} /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></Field>
          <Field label="Role" hint={isSelf ? "You can't change your own role." : undefined}>
            <Select value={form.role} disabled={isSelf} onChange={(e) => set("role", e.target.value as Role)}>
              <option value="admin">Staff (admin)</option>
              <option value="superadmin">Superadmin</option>
            </Select>
          </Field>
          <Field label={user ? "New password" : "Password"} hint={user ? "Leave empty to keep the current one." : "At least 8 characters."}>
            <Input type="password" autoComplete="new-password" required={!user} minLength={8} value={form.password} onChange={(e) => set("password", e.target.value)} />
          </Field>
          <Field label="Phone for sign-in codes" hint="Saved once the backend supports phone codes." className="sm:col-span-2">
            <div className="flex items-center gap-2">
              <Input type="tel" disabled placeholder="+91 98765 43210" />
              <PreviewBadge />
            </div>
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
