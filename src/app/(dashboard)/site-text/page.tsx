"use client";

import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { ContentDialog, VisibilityBadge, requireFields, useDraft } from "@/components/shared/content-editor";
import { ImageUpload, PHOTO_TYPES } from "@/components/shared/detail";
import { FormField, SwitchField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/overlays";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { leaveUnsaved } from "@/hooks/use-unsaved-changes";
import { contentApi } from "@/lib/api/endpoints/admin";
import { timeAgo } from "@/lib/format";
import { fieldErrors, useAction } from "@/lib/hooks";
import type { AboutSection, AboutSectionType, HeroSection, TeamMember } from "@/types/api";

type Tab = "home" | "about";

export default function SiteTextPage() {
  const [tab, setTab] = useState<Tab>("home");
  return (
    <>
      <PageHeader eyebrow="Website" title="Site text" description="The words and photos on the website's Home and About pages. Changes go live as soon as you save." />
      <Tabs value={tab} onValueChange={(v) => leaveUnsaved(() => setTab(v as Tab))} className="mb-5">
        <TabsList>
          <TabsTrigger value="home">Home page</TabsTrigger>
          <TabsTrigger value="about">About page</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="max-w-3xl space-y-6">
        {tab === "home" ? (
          <>
            <HeroCard />
          </>
        ) : (
          <>
            <AboutCards />
            <TeamCard />
          </>
        )}
      </div>
    </>
  );
}

/** Card wrapping an inline form, with a Save button that only wakes up once something changed. */
function FormCard({ title, description, meta, dirty, saving, onSubmit, children }: { title: string; description: string; meta?: string; dirty: boolean; saving: boolean; onSubmit: () => void; children: ReactNode }) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
        <CardFooter className="mt-5 justify-between gap-3 border-t pt-4">
          <span className="text-xs text-muted-foreground">{meta}</span>
          <Button type="submit" disabled={!dirty || saving}>{saving && <Spinner />} Save</Button>
        </CardFooter>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Home page
// ---------------------------------------------------------------------------

function HeroCard() {
  const hero = useQuery({ queryKey: ["content", "hero"], queryFn: contentApi.hero.list });
  if (hero.error) return <Card><ErrorState error={hero.error} onRetry={() => hero.refetch()} /></Card>;
  if (!hero.data) return <Card><LoadingState /></Card>;
  // The site shows the first active hero; there is normally exactly one.
  const current = hero.data.find((h) => h.is_active) ?? hero.data[0] ?? null;
  return <HeroForm key={current?.id ?? "new"} hero={current} />;
}

function HeroForm({ hero }: { hero: HeroSection | null }) {
  const draft = useDraft({
    title: hero?.title ?? "",
    subtitle: hero?.subtitle ?? "",
    cta_text: hero?.cta_text ?? "Donate Now",
    cta_link: hero?.cta_link ?? "/donate",
  });
  const { values, set } = draft;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(
    () => {
      const image = draft.file ? { background_image: draft.file } : {};
      return hero ? contentApi.hero.update(hero.id, { ...draft.changes, ...image }) : contentApi.hero.create({ ...values, ...image, is_active: true });
    },
    { invalidate: [["content", "hero"]], success: "Home page banner saved." },
  );

  function submit() {
    const next = requireFields(values, { title: "a headline", cta_text: "the button text", cta_link: "where the button goes" });
    setErrors(next);
    if (!Object.keys(next).length) save.mutate(undefined, { onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <FormCard title="Banner" description="The large headline and button at the top of the home page." meta={hero ? `Last changed ${timeAgo(hero.updated_at)}` : undefined} dirty={draft.dirty} saving={save.isPending} onSubmit={submit}>
      <FormField label="Headline" required error={errors.title}>
        <Input value={values.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
      </FormField>
      <FormField label="Line under the headline" error={errors.subtitle}>
        <Textarea rows={2} value={values.subtitle} onChange={(e) => set("subtitle", e.target.value)} maxLength={300} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Button text" required error={errors.cta_text}>
          <Input value={values.cta_text} onChange={(e) => set("cta_text", e.target.value)} maxLength={100} />
        </FormField>
        <FormField label="Button goes to" required hint="A page on the site, e.g. /donate" error={errors.cta_link}>
          <Input value={values.cta_link} onChange={(e) => set("cta_link", e.target.value)} maxLength={200} />
        </FormField>
      </div>
      <ImageUpload label="Background photo" preview="photo" accept={PHOTO_TYPES} maxMB={10} current={hero?.background_image} file={draft.file} onChange={draft.setFile} hint="Wide and uncluttered, at least 1600 px across." />
    </FormCard>
  );
}

const ABOUT_SECTIONS: { type: AboutSectionType; heading: string; description: string }[] = [
  { type: "story", heading: "Our Story", description: "The About page's opening heading and text. Leave a blank line between paragraphs. The photo replaces the large photo beside it." },
  { type: "mission", heading: "Our Mission", description: "The Mission card on the About page; its text also shows in the home page's About section." },
  { type: "vision", heading: "Our Vision", description: "The Vision card on the About page; its text also shows in the home page's About section. The photo goes in the card." },
  { type: "values", heading: "Our Values", description: "The About page's value cards. Write one value per line, like “Compassion: We listen and respond with empathy.”" },
];

function AboutCards() {
  const about = useQuery({ queryKey: ["content", "about"], queryFn: contentApi.about.list });
  if (about.error) return <Card><ErrorState error={about.error} onRetry={() => about.refetch()} /></Card>;
  if (!about.data) return <Card><LoadingState /></Card>;
  return (
    <>
      {ABOUT_SECTIONS.map((s) => {
        const section = about.data.find((a) => a.section_type === s.type) ?? null;
        return <AboutForm key={`${s.type}-${section?.id ?? "new"}`} meta={s} section={section} />;
      })}
    </>
  );
}

function AboutForm({ meta, section }: { meta: (typeof ABOUT_SECTIONS)[number]; section: AboutSection | null }) {
  const draft = useDraft({ title: section?.title ?? meta.heading, content: section?.content ?? "" });
  const { values, set } = draft;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(
    () => {
      const image = draft.file ? { image: draft.file } : {};
      return section ? contentApi.about.update(section.id, { ...draft.changes, ...image }) : contentApi.about.create({ ...values, ...image, section_type: meta.type });
    },
    { invalidate: [["content", "about"]], success: `${values.title} saved.` },
  );

  function submit() {
    const next = requireFields(values, { title: "a heading", content: "the text" });
    setErrors(next);
    if (!Object.keys(next).length) save.mutate(undefined, { onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <FormCard title={meta.heading} description={meta.description} meta={section ? `Last changed ${timeAgo(section.updated_at)}` : "Not on the site yet"} dirty={draft.dirty} saving={save.isPending} onSubmit={submit}>
      <FormField label="Heading" required error={errors.title}>
        <Input value={values.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
      </FormField>
      <FormField label="Text" required error={errors.content}>
        <Textarea rows={4} value={values.content} onChange={(e) => set("content", e.target.value)} />
      </FormField>
      <ImageUpload label="Photo (optional)" preview="photo" accept={PHOTO_TYPES} maxMB={10} current={section?.image} file={draft.file} onChange={draft.setFile} />
    </FormCard>
  );
}

function TeamCard() {
  const team = useQuery({ queryKey: ["content", "team"], queryFn: contentApi.team.list });
  const [editing, setEditing] = useState<TeamMember | "new" | null>(null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team</CardTitle>
        <CardDescription>The About page&apos;s team section. It only shows once someone is added and visible.</CardDescription>
        <CardAction><Button size="sm" variant="outline" onClick={() => setEditing("new")}><Plus /> Add person</Button></CardAction>
      </CardHeader>
      <CardContent>
        {team.error ? (
          <ErrorState error={team.error} onRetry={() => team.refetch()} />
        ) : !team.data ? (
          <LoadingState />
        ) : team.data.length === 0 ? (
          <EmptyState
            compact
            icon={<Users />}
            title="No team members yet"
            description="Add the people behind the foundation to show a team section on the About page."
            action={<Button variant="outline" onClick={() => setEditing("new")}><Plus /> Add person</Button>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {team.data.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {t.photo ? <img src={t.photo} alt="" className="size-10 rounded-full object-cover" /> : <span className="flex size-10 items-center justify-center rounded-full bg-navy-soft text-xs font-semibold text-navy" aria-hidden>{t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block font-medium text-navy">{t.name}</span>
                  <span className="text-[13px] text-muted-foreground">{t.role}</span>
                </span>
                {!t.is_active && <VisibilityBadge active={false} />}
                <Button variant="ghost" size="icon" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}><Pencil /></Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {editing && <TeamDialog key={editing === "new" ? "new" : editing.id} member={editing === "new" ? null : editing} nextOrder={team.data?.length ?? 0} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function TeamDialog({ member, nextOrder, onClose }: { member: TeamMember | null; nextOrder: number; onClose: () => void }) {
  const draft = useDraft({ name: member?.name ?? "", role: member?.role ?? "", bio: member?.bio ?? "", linkedin: member?.linkedin ?? "", is_active: member?.is_active ?? true });
  const { values, set } = draft;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const key = [["content", "team"]];
  const save = useAction(
    () => {
      const photo = draft.file ? { photo: draft.file } : {};
      return member ? contentApi.team.update(member.id, { ...draft.changes, ...photo }) : contentApi.team.create({ ...values, ...photo, display_order: nextOrder });
    },
    { invalidate: key, success: `${values.name || "Team member"} saved.` },
  );
  // Guarded rather than `member!.id`, which the React Compiler would read during render for a new member.
  const remove = useAction(async () => {
    if (member) await contentApi.team.remove(member.id);
  }, { invalidate: key, success: "Removed from the team." });

  function submit() {
    const next = requireFields(values, { name: "a name", role: "their role" });
    if (values.linkedin && !/^https?:\/\//.test(values.linkedin)) next.linkedin = "Paste the full link, starting with https://";
    setErrors(next);
    if (Object.keys(next).length) return;
    if (!draft.dirty) return onClose();
    save.mutate(undefined, { onSuccess: onClose, onError: (err) => setErrors(fieldErrors(err)) });
  }

  return (
    <ContentDialog
      title={member ? `Edit ${member.name}` : "Add a team member"}
      description="Shown on the About page."
      dirty={draft.dirty}
      saving={save.isPending}
      onSubmit={submit}
      onClose={onClose}
      extraActions={member && <Button type="button" variant="ghost" className="text-danger hover:text-danger" onClick={() => setConfirmDelete(true)}><Trash2 /> Remove</Button>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" required error={errors.name}>
          <Input value={values.name} onChange={(e) => set("name", e.target.value)} maxLength={200} />
        </FormField>
        <FormField label="Role" required error={errors.role}>
          <Input value={values.role} onChange={(e) => set("role", e.target.value)} maxLength={200} placeholder="e.g. Programs Director" />
        </FormField>
      </div>
      <FormField label="Short bio" error={errors.bio}>
        <Textarea rows={3} value={values.bio} onChange={(e) => set("bio", e.target.value)} />
      </FormField>
      <FormField label="LinkedIn" error={errors.linkedin}>
        <Input type="url" value={values.linkedin} onChange={(e) => set("linkedin", e.target.value.trim())} placeholder="https://www.linkedin.com/in/…" />
      </FormField>
      <ImageUpload label="Photo" accept={PHOTO_TYPES} current={member?.photo} file={draft.file} onChange={draft.setFile} hint="A square head-and-shoulders photo." />
      <SwitchField label="Show on the website" checked={values.is_active} onChange={(v) => set("is_active", v)} />
      <ConfirmDialog open={confirmDelete} title={`Remove ${member?.name}?`} confirmLabel="Remove" loading={remove.isPending} onClose={() => setConfirmDelete(false)} onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })} message="They come off the About page. To take them down for now, hide them instead." />
    </ContentDialog>
  );
}
