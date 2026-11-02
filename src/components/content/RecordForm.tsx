"use client";

import { useState } from "react";
import { ImageUpload } from "@/components/ui/data";
import { Field, Input, Textarea, Toggle } from "@/components/ui/primitives";

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "long" | "number" | "url" | "image" | "toggle" | "slug";
  hint?: string;
  required?: boolean;
  /** Spans both columns in the two-column layout. */
  wide?: boolean;
};

export type Values = Record<string, unknown>;

/** Initial values for a form: the record's values, or empty defaults for a new one. */
export function initialValues(fields: FieldDef[], record?: Values | null): Values {
  const out: Values = {};
  for (const f of fields) {
    if (f.type === "image") continue; // images are sent only when a new file is chosen
    const fallback = f.type === "toggle" ? true : f.type === "number" ? 0 : "";
    out[f.name] = record?.[f.name] ?? fallback;
  }
  return out;
}

/** Holds form values plus newly chosen image files. */
export function useRecordForm(fields: FieldDef[], record?: Values | null) {
  const [values, setValues] = useState<Values>(() => initialValues(fields, record));
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));
  const setFile = (name: string, file: File | null) => setFiles((f) => ({ ...f, [name]: file }));
  const payload = (): Values => {
    const out: Values = { ...values };
    for (const [k, file] of Object.entries(files)) if (file) out[k] = file;
    return out;
  };
  return { values, files, set, setFile, payload };
}

export function RecordForm({
  fields,
  form,
  record,
}: {
  fields: FieldDef[];
  form: ReturnType<typeof useRecordForm>;
  record?: Values | null;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const span = f.wide || f.type === "textarea" || f.type === "long" || f.type === "image" ? "sm:col-span-2" : "";
        if (f.type === "image") {
          return (
            <div key={f.name} className={span}>
              <ImageUpload
                label={f.label}
                current={(record?.[f.name] as string | null) ?? null}
                file={form.files[f.name] ?? null}
                onChange={(file) => form.setFile(f.name, file)}
              />
            </div>
          );
        }
        if (f.type === "toggle") {
          return (
            <div key={f.name} className="flex items-end sm:col-span-2">
              <Toggle checked={Boolean(form.values[f.name])} onChange={(v) => form.set(f.name, v)} label={f.label} />
            </div>
          );
        }
        const value = String(form.values[f.name] ?? "");
        return (
          <Field key={f.name} label={f.label} hint={f.hint} className={span}>
            {f.type === "textarea" || f.type === "long" ? (
              <Textarea
                value={value}
                required={f.required}
                rows={f.type === "long" ? 12 : 4}
                onChange={(e) => form.set(f.name, e.target.value)}
              />
            ) : (
              <Input
                value={value}
                required={f.required}
                type={f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
                pattern={f.type === "slug" ? "[a-z0-9-]+" : undefined}
                onChange={(e) => form.set(f.name, f.type === "number" ? Number(e.target.value) : e.target.value)}
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}
