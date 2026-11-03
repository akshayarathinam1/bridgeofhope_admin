import { api, download, toFormData } from "@/lib/api/client";
import type {
  ActionResult,
  AdminUser,
  DashboardStats,
  DonationDetail,
  DonationListItem,
  Enquiry,
  FoundationSettings,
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
  create: (values: AdminInput) => api<AdminUser & { message: string }>("admin/users/", { method: "POST", body: values }),
  update: (id: number, values: Partial<AdminInput>) => api<AdminUser>(`admin/users/${id}/`, { method: "PATCH", body: values }),
  setActive: (id: number, active: boolean) =>
    api<ActionResult>(`admin/users/${id}/${active ? "activate" : "deactivate"}/`, { method: "POST" }),
  sendPasswordReset: (id: number) => api<ActionResult>(`admin/users/${id}/password-reset/`, { method: "POST" }),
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

export const notificationsApi = {
  list: () => api<NotificationItem[]>("admin/notifications/"),
  markAllRead: () => api<ActionResult>("admin/notifications/mark-read/", { method: "POST" }),
};
