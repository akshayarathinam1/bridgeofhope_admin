"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button, Card, ErrorState, Field, Input, PageHeader, Spinner, Textarea } from "@/components/ui/primitives";
import { settingsApi } from "@/lib/api/endpoints/preview";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { OrgSettings } from "@/types/api";

type Key = Exclude<keyof OrgSettings, "updated_at">;

const SECTIONS: { title: string; description: string; fields: { key: Key; label: string; long?: boolean; type?: string }[] }[] = [
  {
    title: "Organisation",
    description: "Printed on 80G receipts and shown in the website footer.",
    fields: [
      { key: "org_name", label: "Legal name" },
      { key: "org_email", label: "Email", type: "email" },
      { key: "org_phone", label: "Phone", type: "tel" },
      { key: "org_address", label: "Address", long: true },
      { key: "org_pan", label: "PAN" },
      { key: "org_80g_reg_no", label: "80G registration no." },
      { key: "org_12a_reg_no", label: "12A registration no." },
      { key: "org_darpan_id", label: "NGO Darpan ID" },
    ],
  },
  {
    title: "Offline giving",
    description: "UPI and bank details shown on the donate page.",
    fields: [
      { key: "upi_id", label: "UPI ID" },
      { key: "bank_account_name", label: "Account name" },
      { key: "bank_account_number", label: "Account number" },
      { key: "bank_ifsc", label: "IFSC" },
      { key: "bank_name", label: "Bank" },
    ],
  },
  {
    title: "Social links",
    description: "Leave empty to hide an icon.",
    fields: [
      { key: "social_facebook", label: "Facebook", type: "url" },
      { key: "social_instagram", label: "Instagram", type: "url" },
      { key: "social_linkedin", label: "LinkedIn", type: "url" },
      { key: "social_youtube", label: "YouTube", type: "url" },
    ],
  },
  {
    title: "Notifications",
    description: "Who gets an email for new donations and contact messages. Separate addresses with commas.",
    fields: [{ key: "notify_emails", label: "Notification emails", long: true }],
  },
];

export default function SettingsPage() {
  const settings = useQuery({ queryKey: ["settings"], queryFn: settingsApi.get });

  return (
    <>
      <PageHeader
        title="Settings"
        preview
        description={settings.data ? `Last changed ${formatDateTime(settings.data.updated_at)}` : undefined}
      />
      {settings.error ? (
        <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
      ) : !settings.data ? (
        <Spinner />
      ) : (
        <SettingsForm key={settings.data.updated_at} initial={settings.data} />
      )}
    </>
  );
}

function SettingsForm({ initial }: { initial: OrgSettings }) {
  const [values, setValues] = useState(initial);
  const save = useAction(() => settingsApi.update(values), { invalidate: [["settings"]], success: "Settings saved." });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {SECTIONS.map((section) => (
        <Card key={section.title} className="p-5">
          <h2 className="font-semibold text-ink">{section.title}</h2>
          <p className="mb-4 text-sm text-muted">{section.description}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {section.fields.map((f) => (
              <Field key={f.key} label={f.label} className={f.long ? "sm:col-span-2" : ""}>
                {f.long ? (
                  <Textarea rows={2} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                ) : (
                  <Input type={f.type ?? "text"} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                )}
              </Field>
            ))}
          </div>
        </Card>
      ))}
      <div className="sticky bottom-4 flex justify-end">
        <Button type="submit" loading={save.isPending} className="shadow-lg">Save settings</Button>
      </div>
    </form>
  );
}
