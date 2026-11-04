import { api, download, toFormData } from "@/lib/api/client";
import type {
  AboutSection,
  ActionResult,
  AdminUser,
  AuditLogEntry,
  DashboardStats,
  GalleryImage,
  HeroSection,
  ImpactStat,
  NotificationLogEntry,
  Program,
  ReconciliationRun,
  Subscription,
  TeamMember,
  DonationDetail,
  DonationListItem,
  Enquiry,
  VolunteerApp,
  FoundationSettings,
  MockEmailPreview,
  NotificationItem,
  Paginated,
  Refund,
  Report,
  ReportFormat,
  ReportType,
  Role,
  Transaction,
  TransactionDetail,
  TrendPoint,
} from "@/types/api";

type Query = Record<string, string | number | undefined>;

export const fetchDashboard = () => api<DashboardStats>("admin/dashboard/");

/** Net donations per month in the range, for the overview chart. */
export const fetchTrend = (from_date: string, to_date: string) =>
  api<TrendPoint[]>("admin/dashboard/trend/", { query: { from_date, to_date } });

// ---------------------------------------------------------------------------
// Donations and receipts
// ---------------------------------------------------------------------------

export const donationsApi = {
  list: (query: Query) => api<Paginated<DonationListItem>>("admin/donations/", { query }),
  get: (id: string) => api<DonationDetail>(`admin/donations/${id}/`),
  exportCsv: (query: Query) => download("admin/donations/export/", query, "donations.csv"),
};

export const receiptsApi = {
  download: (id: number, receiptNumber: string) =>
    download(`admin/receipts/${id}/download/`, undefined, `${receiptNumber.replace(/\//g, "-")}.pdf`),
  resend: (id: number) => api<ActionResult>(`admin/receipts/${id}/resend/`, { method: "POST" }),
};

// ---------------------------------------------------------------------------
// Transactions and refunds
// ---------------------------------------------------------------------------

export const transactionsApi = {
  list: (query: Query) => api<Paginated<Transaction>>("admin/transactions/", { query }),
  get: (id: string) => api<TransactionDetail>(`admin/transactions/${id}/`),
  refund: (id: string, body: { amount_inr: number; reason: string }) =>
    api<ActionResult & { refund: Refund }>(`admin/transactions/${id}/refunds/`, { method: "POST", body }),
};

// ---------------------------------------------------------------------------
// Contact enquiries
// ---------------------------------------------------------------------------

export const enquiriesApi = {
  list: (query: Query) => api<Paginated<Enquiry>>("admin/inquiries/", { query }),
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
  /** The backend emails the new admin a link to set their own password. */
  create: (values: AdminInput) => api<AdminUser & { message: string } & MockEmailPreview>("admin/users/", { method: "POST", body: values }),
  update: (id: number, values: Partial<AdminInput>) => api<AdminUser>(`admin/users/${id}/`, { method: "PATCH", body: values }),
  setActive: (id: number, active: boolean) =>
    api<ActionResult>(`admin/users/${id}/${active ? "activate" : "deactivate"}/`, { method: "POST" }),
  sendPasswordReset: (id: number) => api<ActionResult & MockEmailPreview>(`admin/users/${id}/password-reset/`, { method: "POST" }),
  /** Emails a fresh invitation link and invalidates the old one. Only for admins who haven't set a password yet. */
  resendInvite: (id: number) => api<ActionResult & MockEmailPreview>(`admin/users/${id}/resend-invite/`, { method: "POST" }),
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
// Super Admin: monthly donations, reconciliation, logs
// ---------------------------------------------------------------------------

export const subscriptionsApi = {
  list: (query: Query) => api<Paginated<Subscription>>("admin/subscriptions/", { query }),
  /** Cancels at Razorpay first, so the donor stops being charged. */
  cancel: (id: string) => api<ActionResult>(`admin/subscriptions/${id}/cancel/`, { method: "POST" }),
};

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
