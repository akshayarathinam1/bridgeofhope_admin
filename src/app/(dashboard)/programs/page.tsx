"use client";

import { ListEditor } from "@/components/content/ListEditor";
import { PageHeader } from "@/components/ui/primitives";
import { programsApi } from "@/lib/api/endpoints/content";
import type { Program } from "@/types/api";

export default function ProgramsPage() {
  return (
    <>
      <PageHeader title="Programs" description="The programs listed on the website. Drag to change the order." />
      <ListEditor<Program>
        queryKey={["programs"]}
        resource={programsApi}
        noun="Program"
        title={(p) => p.name}
        subtitle={(p) => p.tagline || `/${p.slug}`}
        thumbnail={(p) => p.cover_image}
        emptyHint="Add your first program, e.g. Education or Healthcare."
        fields={[
          { name: "name", label: "Name", required: true },
          { name: "slug", label: "URL slug", type: "slug", required: true, hint: "Lowercase letters, numbers and dashes, e.g. education." },
          { name: "tagline", label: "Tagline", wide: true },
          { name: "description", label: "Description", type: "long", required: true },
          { name: "icon", label: "Icon", hint: "Emoji or icon name." },
          { name: "cover_image", label: "Cover image", type: "image" },
          { name: "is_active", label: "Show on website", type: "toggle" },
        ]}
      />
    </>
  );
}
