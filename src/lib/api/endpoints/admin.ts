import { api, download, toFormData } from "@/lib/api/client";
import type {
  AdminUser,
  Campaign,
  DashboardStats,
  DonationDetail,
  DonationListItem,
  Inquiry,
  Paginated,
  Role,
  SubscriptionItem,
} from "@/types/api";

type Query = Record<string, string | number | undefined>;

export const fetchDashboard = () => api<DashboardStats>("admin/dashboard/");

// ---------------------------------------------------------------------------
// Donations, subscriptions, receipts
// ---------------------------------------------------------------------------

export const donationsApi = {
  list: (query: Query) => api<Paginated<DonationListItem>>("admin/donations/", { query }),
  get: (id: string) => api<DonationDetail>(`admin/donations/${id}/`),
  exportCsv: (query: Query) => download("admin/donations/export/", query, "donations.csv"),
  refund: (id: string, body: { amount_inr?: number; reason?: string }) =>
    api<{ success: boolean; message: string }>(`admin/donations/${id}/refund/`, { method: "POST", body }),
};

export const subscriptionsApi = {
  list: (query: Query) => api<Paginated<SubscriptionItem>>("admin/subscriptions/", { query }),
  cancel: (id: string) =>
    api<{ success: boolean; message: string }>(`admin/subscriptions/${id}/cancel/`, { method: "POST" }),
};

export const receiptsApi = {
  download: (id: number, receiptNumber: string) =>
    download(`admin/receipts/${id}/download/`, undefined, `${receiptNumber.replace(/\//g, "-")}.pdf`),
  resend: (id: number) => api<{ success: boolean; message: string }>(`admin/receipts/${id}/resend/`, { method: "POST" }),
  regenerate: (id: number) =>
    api<{ success: boolean; message: string }>(`admin/receipts/${id}/regenerate/`, { method: "POST" }),
};

// ---------------------------------------------------------------------------
// Campaigns
// ---------------------------------------------------------------------------

export const campaignsApi = {
  list: (query: Query) => api<Paginated<Campaign>>("admin/campaigns/", { query }),
  create: (values: Record<string, unknown>) => api<Campaign>("admin/campaigns/", { method: "POST", body: values }),
  update: (id: number, values: Record<string, unknown>) =>
    api<Campaign>(`admin/campaigns/${id}/`, { method: "PATCH", body: values }),
  /** Cover image goes separately: multipart can't carry the nested preset amounts. */
  uploadCover: (id: number, file: File) =>
    api<Campaign>(`admin/campaigns/${id}/`, { method: "PATCH", body: toFormData({ cover_image: file }) }),
  remove: (id: number) => api<void>(`admin/campaigns/${id}/`, { method: "DELETE" }),
};

// ---------------------------------------------------------------------------
// Inquiries
// ---------------------------------------------------------------------------

export const inquiriesApi = {
  list: (query: Query) => api<Paginated<Inquiry>>("admin/inquiries/", { query }),
  update: (id: number, values: Partial<Pick<Inquiry, "status" | "admin_notes">>) =>
    api<Inquiry>(`admin/inquiries/${id}/`, { method: "PATCH", body: values }),
};

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export interface UserInput {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  password?: string;
}

export const usersApi = {
  list: (query: Query) => api<Paginated<AdminUser>>("admin/users/", { query }),
  create: (values: UserInput) => api<AdminUser>("admin/users/", { method: "POST", body: values }),
  update: (id: number, values: Partial<UserInput>) =>
    api<AdminUser>(`admin/users/${id}/`, { method: "PATCH", body: values }),
  setActive: (id: number, active: boolean) =>
    api<{ success: boolean; message: string }>(`admin/users/${id}/${active ? "activate" : "deactivate"}/`, {
      method: "POST",
    }),
};
