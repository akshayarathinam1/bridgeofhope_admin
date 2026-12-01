import { api, download, toFormData } from "@/lib/api/client";
import type {
  AboutSection,
  ActionResult,
  AdminUser,
  AuditLogEntry,
  CauseAllocation,
  DashboardStats,
  OverviewStats,
  GalleryImage,
  HeroSection,
  ImpactStat,
  NotificationLogEntry,
  Program,
  ReconciliationRun,
  TeamMember,
  DonationDetail,
  DonationListItem,
  Enquiry,
  VolunteerApp,
  FoundationSettings,
  NotificationItem,
  Paginated,
  Report,
  ReportFormat,
  ReportType,
  Role,
  TrendPoint,
} from "@/types/api";

type Query = Record<string, string | number | undefined>;

export const fetchDashboard = () => api<DashboardStats>("admin/dashboard/");

/** Net donations per month in the range, for the overview chart. */
export const fetchTrend = (from_date: string, to_date: string) =>
  api<TrendPoint[]>("admin/dashboard/trend/", { query: { from_date, to_date } });

/** Super Admin overview cards: children, staff, active donors, all-time donations. */
export const fetchOverviewStats = () => api<OverviewStats>("admin/dashboard/stats/");

/** Net donations per cause; the backend defaults to this financial year when dates are omitted. */
export const fetchCauseAllocation = (from_date?: string, to_date?: string) =>
  api<CauseAllocation>("admin/dashboard/causes/", { query: { from_date, to_date } });

// ---------------------------------------------------------------------------
// Donations and receipts
// ---------------------------------------------------------------------------

export const donationsApi = {
  list: (query: Query) => api<Paginated<DonationListItem>>("admin/donations/", { query }),
  get: (id: string) => api<DonationDetail>(`admin/donations/${id}/`),
  exportCsv: (query: Query) => download("admin/donations/export/", query, "donations.csv"),
  /** Confirm a manual bank transfer arrived: marks it paid and emails the 80G receipt. */
  markPaid: (id: string, bank_reference?: string) =>
    api<DonationDetail>(`admin/donations/${id}/mark-paid/`, { method: "POST", body: { bank_reference: bank_reference ?? "" } }),
  /** A bank-transfer pledge whose money never arrived. */
  markFailed: (id: string, reason: string) =>
    api<DonationDetail>(`admin/donations/${id}/mark-failed/`, { method: "POST", body: { reason } }),
};

export const receiptsApi = {
  download: (id: number, receiptNumber: string) =>
    download(`admin/receipts/${id}/download/`, undefined, `${receiptNumber.replace(/\//g, "-")}.html`),
  resend: (id: number) => api<ActionResult>(`admin/receipts/${id}/resend/`, { method: "POST" }),
};

// ---------------------------------------------------------------------------
// Contact enquiries
// ---------------------------------------------------------------------------

export const enquiriesApi = {
  // Volunteer applications share the endpoint; they have their own page (volunteersApi).
  list: (query: Query) => api<Paginated<Enquiry>>("admin/inquiries/", { query: { ...query, exclude_inquiry_type: "volunteer" } }),
  get: (id: number) => api<Enquiry>(`admin/inquiries/${id}/`),
  update: (id: number, values: Partial<Pick<Enquiry, "status" | "admin_notes">>) =>
    api<Enquiry>(`admin/inquiries/${id}/`, { method: "PATCH", body: values }),
  remove: (id: number) => api<void>(`admin/inquiries/${id}/`, { method: "DELETE" }),
};

// ---------------------------------------------------------------------------
// Volunteer applications (Inquiry filtered by inquiry_type=volunteer)
// ---------------------------------------------------------------------------

export const volunteersApi = {
  list: (query: Query) => api<Paginated<VolunteerApp>>("admin/inquiries/", { query: { ...query, inquiry_type: "volunteer" } }),
  get: (id: number) => api<VolunteerApp>(`admin/inquiries/${id}/`),
  update: (id: number, values: Partial<Pick<VolunteerApp, "status" | "admin_notes">>) =>
    api<VolunteerApp>(`admin/inquiries/${id}/`, { method: "PATCH", body: values }),
  remove: (id: number) => api<void>(`admin/inquiries/${id}/`, { method: "DELETE" }),
};


// ---------------------------------------------------------------------------
// Admin accounts
// ---------------------------------------------------------------------------

export interface AdminInput {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
}

export const adminsApi = {
  list: (query: Query) => api<Paginated<AdminUser>>("admin/users/", { query }),
  /** No password to set: the new admin signs in with their email and an emailed code. */
  /** The backend emails the new admin their sign-in steps (Resend); `welcome_email_sent` says whether it went. */
  create: (values: AdminInput) =>
    api<AdminUser & { message: string; welcome_email_sent: boolean }>("admin/users/", { method: "POST", body: values }),
  update: (id: number, values: Partial<AdminInput>) => api<AdminUser>(`admin/users/${id}/`, { method: "PATCH", body: values }),
  /** Email the welcome message with sign-in steps again. 400 if deactivated, 503 if the email fails. */
  resendWelcome: (id: number) => api<ActionResult>(`admin/users/${id}/resend-welcome/`, { method: "POST" }),
  /** With notify (default), the backend emails them that their access was turned off / back on. */
  setActive: (id: number, active: boolean, notify = true) =>
    api<ActionResult & { email_sent: boolean | null }>(`admin/users/${id}/${active ? "activate" : "deactivate"}/`, {
      method: "POST",
      body: { notify },
    }),
};

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export const reportsApi = {
  get: (type: ReportType, from_date: string, to_date: string) =>
    api<Report>(`admin/reports/${type}/`, { query: { from_date, to_date } }),
  export: (type: ReportType, format: ReportFormat, from_date: string, to_date: string) =>
    download(`admin/reports/${type}/export/`, { format, from_date, to_date }, `${type}-report.${format}`),
};

// ---------------------------------------------------------------------------
// Foundation settings and notifications
// ---------------------------------------------------------------------------

export const foundationApi = {
  get: () => api<FoundationSettings>("admin/settings/foundation/"),
  /** Multipart only when a new logo is attached. */
  update: (values: Partial<Omit<FoundationSettings, "logo" | "updated_at">> & { logo?: File }) =>
    api<FoundationSettings>("admin/settings/foundation/", {
      method: "PATCH",
      body: values.logo ? toFormData(values) : values,
    }),
};

// ---------------------------------------------------------------------------
// Website content (staff). Unpaginated lists except the gallery.
// ---------------------------------------------------------------------------

/** Fields a content form edits; an image field may carry a new File to upload. */
type ContentInput<T> = { [K in keyof T]?: T[K] extends string | null ? T[K] | File : T[K] };

/** CRUD for one CMS collection. Multipart only when a file is attached. */
function contentCollection<T extends { id: number }>(path: string) {
  const body = (values: ContentInput<T>) =>
    Object.values(values).some((v) => v instanceof File) ? toFormData(values as Record<string, unknown>) : values;
  return {
    list: () => api<T[]>(`admin/content/${path}/`),
    create: (values: ContentInput<T>) => api<T>(`admin/content/${path}/`, { method: "POST", body: body(values) }),
    update: (id: number, values: ContentInput<T>) => api<T>(`admin/content/${path}/${id}/`, { method: "PATCH", body: body(values) }),
    remove: (id: number) => api<void>(`admin/content/${path}/${id}/`, { method: "DELETE" }),
  };
}

export type { ContentInput };

export const contentApi = {
  programs: contentCollection<Program>("programs"),
  hero: contentCollection<HeroSection>("hero"),
  impactStats: contentCollection<ImpactStat>("impact-stats"),
  about: contentCollection<AboutSection>("about"),
  team: contentCollection<TeamMember>("team"),
  gallery: {
    ...contentCollection<GalleryImage>("gallery"),
    list: (query: Query) => api<Paginated<GalleryImage>>("admin/content/gallery/", { query }),
  },
};

// ---------------------------------------------------------------------------
// Super Admin: reconciliation, logs
// ---------------------------------------------------------------------------

export const reconciliationApi = {
  list: (query: Query) => api<Paginated<ReconciliationRun>>("admin/reconciliation/", { query }),
  run: () => api<ActionResult & { run: ReconciliationRun }>("admin/reconciliation/run/", { method: "POST" }),
};

export const notificationLogApi = {
  list: (query: Query) => api<Paginated<NotificationLogEntry>>("admin/notification-log/", { query }),
  retry: (id: string) => api<ActionResult>(`admin/notification-log/${id}/retry/`, { method: "POST" }),
};

export const auditLogApi = {
  list: (query: Query) => api<Paginated<AuditLogEntry>>("admin/audit-log/", { query }),
};

export const notificationsApi = {
  list: () => api<NotificationItem[]>("admin/notifications/"),
  markAllRead: () => api<ActionResult>("admin/notifications/mark-read/", { method: "POST" }),
};
