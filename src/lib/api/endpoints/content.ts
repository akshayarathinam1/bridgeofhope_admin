import { api, toFormData } from "@/lib/api/client";
import type {
  AboutSection,
  FAQ,
  GalleryImage,
  HeroSection,
  ImpactStat,
  PolicyPage,
  Program,
  TeamMember,
} from "@/types/api";

type Values = Record<string, unknown>;

/** Send as multipart only when a file is attached; JSON otherwise. */
function encode(values: Values) {
  return Object.values(values).some((v) => v instanceof File) ? toFormData(values) : values;
}

/** CRUD for an /admin/content/<resource>/ viewset (unpaginated). */
function contentResource<T extends { id: number }>(resource: string) {
  const base = `admin/content/${resource}/`;
  return {
    list: (query?: Record<string, string>) => api<T[]>(base, { query }),
    create: (values: Values) => api<T>(base, { method: "POST", body: encode(values) }),
    update: (id: number, values: Values) => api<T>(`${base}${id}/`, { method: "PATCH", body: encode(values) }),
    remove: (id: number) => api<void>(`${base}${id}/`, { method: "DELETE" }),
  };
}

export const heroApi = contentResource<HeroSection>("hero");
export const impactStatsApi = contentResource<ImpactStat>("impact-stats");
export const aboutApi = contentResource<AboutSection>("about");
export const teamApi = contentResource<TeamMember>("team");
export const programsApi = contentResource<Program>("programs");
export const galleryApi = contentResource<GalleryImage>("gallery");
export const faqsApi = contentResource<FAQ>("faqs");
export const pagesApi = contentResource<PolicyPage>("pages");

/** Persist a new order by writing display_order on every item whose position changed. */
export async function saveOrder<T extends { id: number; display_order: number }>(
  resource: { update: (id: number, values: Values) => Promise<T> },
  ordered: T[],
): Promise<void> {
  await Promise.all(
    ordered.map((item, index) =>
      item.display_order === index ? null : resource.update(item.id, { display_order: index }),
    ),
  );
}
