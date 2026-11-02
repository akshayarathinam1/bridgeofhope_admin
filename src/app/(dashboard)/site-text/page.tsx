"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ListEditor } from "@/components/content/ListEditor";
import { RecordForm, useRecordForm, type FieldDef, type Values } from "@/components/content/RecordForm";
import { Button, Card, ErrorState, PageHeader, Spinner, Tabs } from "@/components/ui/primitives";
import { aboutApi, faqsApi, heroApi, impactStatsApi, pagesApi, teamApi } from "@/lib/api/endpoints/content";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { AboutSection, AboutSectionType, FAQ, HeroSection, ImpactStat, PolicyPage, TeamMember } from "@/types/api";

type Tab = "home" | "about" | "faqs" | "pages";

export default function SiteTextPage() {
  const [tab, setTab] = useState<Tab>("home");
  return (
    <>
      <PageHeader title="Site text" description="Words and images on the home, about and policy pages." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "home", label: "Home" },
          { value: "about", label: "About" },
          { value: "faqs", label: "FAQs" },
          { value: "pages", label: "Policy pages" },
        ]}
      />
      {tab === "home" && <HomeTab />}
      {tab === "about" && <AboutTab />}
      {tab === "faqs" && (
        <ListEditor<FAQ>
          queryKey={["faqs"]}
          resource={faqsApi}
          noun="FAQ"
          title={(f) => f.question}
          subtitle={(f) => f.answer}
          fields={[
            { name: "question", label: "Question", required: true, wide: true },
            { name: "answer", label: "Answer", type: "textarea", required: true },
            { name: "is_active", label: "Show on website", type: "toggle" },
          ]}
        />
      )}
      {tab === "pages" && (
        <ListEditor<PolicyPage>
          queryKey={["pages"]}
          resource={pagesApi}
          noun="Page"
          sortable={false}
          title={(p) => p.title}
          subtitle={(p) => `/${p.slug} · updated ${formatDateTime(p.updated_at)}`}
          emptyHint="Add privacy policy, terms and refund policy pages."
          fields={[
            { name: "title", label: "Title", required: true },
            { name: "slug", label: "URL slug", type: "slug", required: true, hint: "e.g. privacy-policy" },
            { name: "body", label: "Content", type: "long", required: true, hint: "Markdown or HTML." },
            { name: "is_published", label: "Published", type: "toggle" },
          ]}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Home: hero banner + impact numbers
// ---------------------------------------------------------------------------

const HERO_FIELDS: FieldDef[] = [
  { name: "title", label: "Headline", required: true, wide: true },
  { name: "subtitle", label: "Subheading", wide: true },
  { name: "description", label: "Intro text", type: "textarea" },
  { name: "cta_text", label: "Button text" },
  { name: "cta_link", label: "Button link", hint: "e.g. /donate" },
  { name: "background_image", label: "Background image", type: "image" },
  { name: "is_active", label: "Show on website", type: "toggle" },
];

function HomeTab() {
  const hero = useQuery({ queryKey: ["hero"], queryFn: () => heroApi.list() });
  const current = hero.data?.find((h) => h.is_active) ?? hero.data?.[0] ?? null;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 font-semibold text-ink">Hero banner</h2>
        {hero.error ? (
          <Card><ErrorState error={hero.error} onRetry={() => hero.refetch()} /></Card>
        ) : !hero.data ? (
          <Card><Spinner /></Card>
        ) : (
          <SingleRecordCard<HeroSection>
            key={current?.id ?? "new"}
            record={current}
            fields={HERO_FIELDS}
            queryKey={["hero"]}
            save={(values) => (current ? heroApi.update(current.id, values) : heroApi.create(values))}
          />
        )}
      </section>
      <section>
        <h2 className="mb-1 font-semibold text-ink">Impact numbers</h2>
        <p className="mb-3 text-sm text-muted">The counters on the home page, e.g. 500+ Children educated.</p>
        <ListEditor<ImpactStat>
          queryKey={["impact-stats"]}
          resource={impactStatsApi}
          noun="Number"
          title={(s) => `${s.icon ? `${s.icon} ` : ""}${s.value}`}
          subtitle={(s) => s.label}
          fields={[
            { name: "value", label: "Number", required: true, hint: "e.g. 500+ or ₹12L" },
            { name: "label", label: "Label", required: true, hint: "e.g. Children educated" },
            { name: "icon", label: "Icon", hint: "Emoji or icon name." },
            { name: "is_active", label: "Show on website", type: "toggle" },
          ]}
        />
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// About: mission / vision / story / values + team
// ---------------------------------------------------------------------------

const SECTION_LABELS: Record<AboutSectionType, string> = {
  mission: "Our mission",
  vision: "Our vision",
  story: "Our story",
  values: "Our values",
};

const ABOUT_FIELDS: FieldDef[] = [
  { name: "title", label: "Heading", required: true, wide: true },
  { name: "content", label: "Text", type: "long", required: true },
  { name: "image", label: "Image", type: "image" },
];

function AboutTab() {
  const about = useQuery({ queryKey: ["about"], queryFn: () => aboutApi.list() });

  return (
    <div className="space-y-8">
      {about.error ? (
        <Card><ErrorState error={about.error} onRetry={() => about.refetch()} /></Card>
      ) : !about.data ? (
        <Card><Spinner /></Card>
      ) : (
        (Object.keys(SECTION_LABELS) as AboutSectionType[]).map((type) => {
          const record = about.data.find((s) => s.section_type === type) ?? null;
          return (
            <section key={type}>
              <h2 className="mb-3 font-semibold text-ink">{SECTION_LABELS[type]}</h2>
              <SingleRecordCard<AboutSection>
                key={record?.id ?? `new-${type}`}
                record={record}
                fields={ABOUT_FIELDS}
                queryKey={["about"]}
                save={(values) => (record ? aboutApi.update(record.id, values) : aboutApi.create({ ...values, section_type: type }))}
              />
            </section>
          );
        })
      )}
      <section>
        <h2 className="mb-3 font-semibold text-ink">Team</h2>
        <ListEditor<TeamMember>
          queryKey={["team"]}
          resource={teamApi}
          noun="Team member"
          title={(m) => m.name}
          subtitle={(m) => m.role}
          thumbnail={(m) => m.photo}
          fields={[
            { name: "name", label: "Name", required: true },
            { name: "role", label: "Role", required: true },
            { name: "bio", label: "Bio", type: "textarea" },
            { name: "linkedin", label: "LinkedIn URL", type: "url", wide: true },
            { name: "photo", label: "Photo", type: "image" },
            { name: "is_active", label: "Show on website", type: "toggle" },
          ]}
        />
      </section>
    </div>
  );
}

/** Inline form for content that exists once (hero banner, each about section). */
function SingleRecordCard<T extends { id: number }>({
  record,
  fields,
  queryKey,
  save,
}: {
  record: T | null;
  fields: FieldDef[];
  queryKey: string[];
  save: (values: Values) => Promise<T>;
}) {
  const form = useRecordForm(fields, record as Values | null);
  const mutation = useAction(save, { invalidate: [queryKey], success: "Saved. The website will show the change shortly." });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    mutation.mutate(form.payload());
  }

  return (
    <Card className="p-5">
      <form onSubmit={onSubmit} className="space-y-5">
        <RecordForm fields={fields} form={form} record={record as Values | null} />
        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending}>{record ? "Save changes" : "Create"}</Button>
        </div>
      </form>
    </Card>
  );
}
