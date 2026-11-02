"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, Field, Input, PageHeader } from "@/components/ui/primitives";
import { changePassword } from "@/lib/api/endpoints/auth";
import { useSession } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/hooks";

export default function AccountPage() {
  const { user, role } = useSession();
  const [mismatch, setMismatch] = useState(false);
  const save = useAction(
    ({ current, next }: { current: string; next: string }) => changePassword(current, next),
    { success: "Password updated." },
  );

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const next = String(data.get("next"));
    if (next !== data.get("confirm")) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    save.mutate({ current: String(data.get("current")), next }, { onSuccess: () => form.reset() });
  }

  return (
    <>
      <PageHeader title="My account" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-5 text-sm">
          <h2 className="font-semibold text-ink">Profile</h2>
          <Row label="Username" value={user?.username} />
          <Row label="Name" value={[user?.first_name, user?.last_name].filter(Boolean).join(" ") || "—"} />
          <Row label="Email" value={user?.email || "—"} />
          <Row label="Role" value={role === "superadmin" ? "Superadmin" : "Staff (admin)"} />
          <Row label="Last sign-in" value={formatDateTime(user?.last_login)} />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-ink">Change password</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Current password"><Input name="current" type="password" autoComplete="current-password" required /></Field>
            <Field label="New password" hint="At least 8 characters, not too common."><Input name="next" type="password" autoComplete="new-password" minLength={8} required /></Field>
            <Field label="Repeat new password"><Input name="confirm" type="password" autoComplete="new-password" required /></Field>
            {mismatch && <p className="text-sm text-danger">The new passwords don&apos;t match.</p>}
            <Button type="submit" loading={save.isPending}>Update password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-2 last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right text-ink">{value}</span>
    </div>
  );
}
