"use client";

import { useQuery } from "@tanstack/react-query";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ImageUpload } from "@/components/shared/detail";
import { FormField, SwitchField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/overlays";
import { ErrorState, LoadingState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { leaveUnsaved, useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { foundationApi } from "@/lib/api/endpoints/admin";
import { changePassword, notificationPrefsApi, sessionsApi, updateProfile } from "@/lib/api/endpoints/auth";
import { useSession } from "@/lib/auth/session";
import { formatDateTime, timeAgo } from "@/lib/format";
import { fieldErrors, useAction } from "@/lib/hooks";
import { ROLE_LABEL } from "@/lib/permissions";
import type { FoundationSettings, NotificationPrefs } from "@/types/api";

type Tab = "profile" | "foundation" | "security" | "notifications";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SettingsPage() {
  const { can } = useSession();
  const [tab, setTab] = useState<Tab>("profile");
  const tabs: { value: Tab; label: string }[] = [
    { value: "profile", label: "Profile" },
    ...(can("settings.foundation") ? [{ value: "foundation" as const, label: "Foundation" }] : []),
    { value: "security", label: "Security" },
    { value: "notifications", label: "Notifications" },
  ];

  return (
    <>
      <PageHeader eyebrow="Configuration" title="Settings" description={can("settings.foundation") ? "Your profile and sign-in security, and the foundation's details." : "Your profile, sign-in security and email notifications."} />
      {/* Switching tabs unmounts the forms on the current one, so it asks first when they hold edits. */}
      <Tabs value={tab} onValueChange={(v) => leaveUnsaved(() => setTab(v as Tab))} className="mb-5">
        <TabsList>
          {tabs.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <div className="max-w-3xl space-y-6">
        {tab === "profile" && (
          <>
            <ProfileForm />
            <PasswordForm />
          </>
        )}
        {tab === "foundation" && <FoundationTab />}
        {tab === "security" && <SecurityTab />}
        {tab === "notifications" && <NotificationsTab />}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

function ProfileForm() {
  const { user, role, signIn } = useSession();
  const [form, setForm] = useState({ first_name: user?.first_name ?? "", last_name: user?.last_name ?? "", email: user?.email ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(() => updateProfile(form), { success: "Profile saved." });
  const dirty = form.first_name !== user?.first_name || form.last_name !== user?.last_name || form.email !== user?.email;
  useUnsavedChanges(dirty);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.first_name.trim()) next.first_name = "Enter your first name.";
    if (!EMAIL.test(form.email)) next.email = "Enter a valid email address.";
    setErrors(next);
    if (!Object.keys(next).length) save.mutate(undefined, { onSuccess: signIn, onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
      <form onSubmit={onSubmit} noValidate>
        <div className="grid gap-4 px-5 pb-6 pt-1 sm:grid-cols-2 sm:px-6">
          <FormField label="First name" required error={errors.first_name}>
            <Input value={form.first_name} autoComplete="given-name" onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} />
          </FormField>
          <FormField label="Last name" error={errors.last_name}>
            <Input value={form.last_name} autoComplete="family-name" onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} />
          </FormField>
          <FormField label="Email" required error={errors.email} hint="You sign in with this address, and sign-in codes, password resets and notifications go here." className="sm:col-span-2">
            <Input type="email" value={form.email} autoComplete="email" onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          </FormField>
          <FormField label="Username" hint="It can't be changed.">
            <Input value={user?.username ?? ""} disabled />
          </FormField>
          <FormField label="Role" hint="Only a Super Admin can change roles.">
            <Input value={role ? ROLE_LABEL[role] : ""} disabled />
          </FormField>
        </div>
        <CardFooter className="justify-end gap-2">
          <Button type="submit" disabled={save.isPending || !dirty}>{save.isPending && <Spinner />} Save profile</Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { user, signIn } = useSession();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(({ current, next }: { current: string; next: string }) => changePassword(current, next), { success: "Password changed." });
  // The fields are uncontrolled, so typing in any of them marks the form as edited.
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const current = String(data.get("current"));
    const next = String(data.get("next"));
    const found: Record<string, string> = {};
    if (!current) found.old_password = "Enter your current password.";
    if (next.length < 12) found.new_password = "Use at least 12 characters.";
    else if (/^\d+$/.test(next)) found.new_password = "Use letters as well as numbers.";
    else if (user && next.toLowerCase().includes(user.username.toLowerCase())) found.new_password = "Don't include your username.";
    if (next !== data.get("confirm")) found.confirm = "The two new passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(
      { current, next },
      {
        onSuccess: () => {
          form.reset();
          setDirty(false);
          if (user) signIn({ ...user, password_changed_at: new Date().toISOString() });
        },
        onError: (err) => setErrors(fieldErrors(err)),
      },
    );
  }

  return (
    <Card>
      <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
      <form onSubmit={onSubmit} onInput={() => setDirty(true)} noValidate>
        <div className="grid gap-4 px-5 pb-6 pt-1 sm:grid-cols-2 sm:px-6">
          <FormField label="Current password" required error={errors.old_password} className="sm:col-span-2">
            <Input name="current" type="password" autoComplete="current-password" />
          </FormField>
          <FormField label="New password" required error={errors.new_password} hint="At least 12 characters, not all numbers. A short phrase is easy to remember.">
            <Input name="next" type="password" autoComplete="new-password" />
          </FormField>
          <FormField label="Repeat new password" required error={errors.confirm}>
            <Input name="confirm" type="password" autoComplete="new-password" />
          </FormField>
        </div>
        <CardFooter className="justify-end gap-2">
          <Button type="submit" disabled={save.isPending}>{save.isPending && <Spinner />} Change password</Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Foundation
// ---------------------------------------------------------------------------

function FoundationTab() {
  const settings = useQuery({ queryKey: ["foundation"], queryFn: foundationApi.get });
  if (settings.error) return <Card><ErrorState error={settings.error} onRetry={() => settings.refetch()} /></Card>;
  if (!settings.data) return <Card><LoadingState /></Card>;
  return <FoundationForm key={settings.data.updated_at} initial={settings.data} />;
}

function FoundationForm({ initial }: { initial: FoundationSettings }) {
  const [form, setForm] = useState({ name: initial.name, contact_email: initial.contact_email, phone: initial.phone, address: initial.address });
  const [logo, setLogo] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(() => foundationApi.update({ ...form, logo: logo ?? undefined }), { invalidate: [["foundation"]], success: "Foundation details saved." });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const dirty = !!logo || form.name !== initial.name || form.contact_email !== initial.contact_email || form.phone !== initial.phone || form.address !== initial.address;
  useUnsavedChanges(dirty);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Enter the foundation's name.";
    if (!EMAIL.test(form.contact_email)) next.contact_email = "Enter a valid email address.";
    setErrors(next);
    if (!Object.keys(next).length) save.mutate(undefined, { onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Foundation details</CardTitle></CardHeader>
      <form onSubmit={onSubmit} noValidate>
        <div className="grid gap-4 px-5 pb-6 pt-1 sm:grid-cols-2 sm:px-6">
          <p className="text-[13px] text-muted-foreground sm:col-span-2">Printed on 80G receipts and used in emails to donors. Last changed {formatDateTime(initial.updated_at)}.</p>
          <FormField label="Foundation name" required error={errors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={set("name")} />
          </FormField>
          <FormField label="Contact email" required error={errors.contact_email}>
            <Input type="email" value={form.contact_email} onChange={set("contact_email")} />
          </FormField>
          <FormField label="Phone number" error={errors.phone}>
            <Input type="tel" value={form.phone} onChange={set("phone")} placeholder="+91 98765 43210" />
          </FormField>
          <FormField label="Address" error={errors.address} className="sm:col-span-2">
            <Textarea rows={3} value={form.address} onChange={set("address")} />
          </FormField>
          <div className="sm:col-span-2">
            <ImageUpload label="Foundation logo" current={initial.logo} file={logo} onChange={setLogo} hint="PNG, JPG or SVG, square works best." />
          </div>
        </div>
        <CardFooter className="justify-end gap-2">
          <Button type="submit" disabled={save.isPending}>{save.isPending && <Spinner />} Save details</Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Security
// ---------------------------------------------------------------------------

function SecurityTab() {
  const { user, signOut } = useSession();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: sessionsApi.list });
  const revoke = useAction((id: string) => sessionsApi.revoke(id), { invalidate: [["sessions"]], success: (r) => r.message });
  const revokeOthers = useAction(sessionsApi.revokeOthers, { invalidate: [["sessions"]], success: (r) => r.message });
  const [confirmOthers, setConfirmOthers] = useState(false);
  const others = sessions.data?.filter((s) => !s.current).length ?? 0;

  return (
    <>
      <Card>
      <CardHeader><CardTitle>Password</CardTitle></CardHeader>
        <div className="space-y-2 px-5 pb-6 pt-1 text-sm text-navy sm:px-6">
          <p>{user?.password_changed_at ? `Last changed ${timeAgo(user.password_changed_at)}.` : "You haven't changed your password since your account was created."}</p>
          <p className="text-[13px] text-muted-foreground">
            Passwords need at least 12 characters and can&apos;t be all numbers, a common password, or too close to your name or email. A sign-in lasts up to 7 days on each device. Change your password from the Profile tab.
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Where you&apos;re signed in</CardTitle>
          <CardAction>{others > 0 && <Button size="sm" variant="outline" onClick={() => setConfirmOthers(true)}>Sign out of other sessions</Button>}</CardAction>
        </CardHeader>
        {sessions.error ? (
          <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />
        ) : !sessions.data ? (
          <LoadingState />
        ) : (
          <ul className="divide-y divide-line">
            {sessions.data.map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-3.5">
                <MonitorSmartphone className="size-5 shrink-0 text-grey" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-navy">{s.device}{s.current && <span className="ml-2 text-xs font-normal text-success">This device</span>}</p>
                  <p className="text-[13px] text-muted-foreground">{s.ip_address} · {s.current ? "active now" : `last active ${timeAgo(s.last_active)}`}</p>
                </div>
                {!s.current && (
                  <Button size="sm" variant="outline" onClick={() => revoke.mutate(s.id)} disabled={revoke.isPending && revoke.variables === s.id}>{revoke.isPending && revoke.variables === s.id && <Spinner />} Sign out</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
      <CardHeader><CardTitle>Log out</CardTitle></CardHeader>
        <div className="flex flex-col gap-3 px-5 pb-6 pt-1 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-muted-foreground">End your session on this device. You&apos;ll need to sign in again to come back.</p>
          <Button variant="outline" onClick={signOut}><LogOut /> Log out</Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmOthers}
        title="Sign out of other sessions?"
        confirmLabel="Sign out"
        danger={false}
        loading={revokeOthers.isPending}
        onClose={() => setConfirmOthers(false)}
        onConfirm={() => revokeOthers.mutate(undefined, { onSuccess: () => setConfirmOthers(false) })}
        message={`You'll stay signed in here. The other ${others} session${others === 1 ? "" : "s"} will need to sign in again.`}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

function NotificationsTab() {
  const { can } = useSession();
  const prefs = useQuery({ queryKey: ["notification-prefs"], queryFn: notificationPrefsApi.get });
  const save = useAction((values: Partial<NotificationPrefs>) => notificationPrefsApi.update(values), { invalidate: [["notification-prefs"]], success: "Notification settings saved." });

  const options: { key: keyof NotificationPrefs; label: string; description: string; show: boolean }[] = [
    { key: "payment_failed", label: "Failed payments", description: "When a donor's payment fails at Razorpay.", show: can("transactions.view") },
    { key: "refund_updates", label: "Refunds", description: "When a refund is requested and when Razorpay confirms it.", show: can("transactions.view") },
    { key: "new_enquiry", label: "New enquiries", description: "When someone sends a message through the website.", show: can("enquiries.manage") },
    { key: "admin_changes", label: "Admin accounts", description: "When an administrator is added, deactivated or changes role.", show: can("admins.manage") },
  ];

  return (
    <Card>
      <CardHeader><CardTitle>Email notifications</CardTitle></CardHeader>
      {prefs.error ? (
        <ErrorState error={prefs.error} onRetry={() => prefs.refetch()} />
      ) : !prefs.data ? (
        <LoadingState />
      ) : (
        <div className="divide-y divide-line px-5">
          <p className="py-3 text-[13px] text-muted-foreground">Choose what we email you about. The bell at the top of the page shows these whether or not you get emails.</p>
          {options.filter((o) => o.show).map((o) => (
            <SwitchField key={o.key} label={o.label} description={o.description} checked={prefs.data[o.key]} disabled={save.isPending} onChange={(value) => save.mutate({ [o.key]: value })} />
          ))}
        </div>
      )}
    </Card>
  );
}
