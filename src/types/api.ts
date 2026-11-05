// Types for the admin API. Existing endpoints mirror apps/admin_api/serializers.py in
// bridge-of-hope-backend; new ones follow docs/backend-contract.md.

export type Role = "superadmin" | "admin";

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role | "user";
  last_login: string | null;
  date_joined: string;
  password_changed_at: string | null;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: UserProfile;
}

/** Shape the backend will return once emailed sign-in codes ship (see docs/backend-contract.md). */
export interface MfaChallenge {
  mfa_required: true;
  mfa_token: string;
  /** Masked address the code went to, e.g. "a•••@bridgeofhope.org". */
  email_hint: string;
}

export interface ActionResult {
  success: boolean;
  message: string;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export interface DashboardAlert {
  kind: "payment_failed" | "subscription_halted" | "enquiries_waiting";
  tone: "danger" | "pending";
  title: string;
  body: string;
  href: string;
}

export interface DashboardActivity {
  kind: "donation" | "payment_failed" | "enquiry";
  at: string;
  title: string;
  body: string;
  href: string;
}

/** All-time value plus this month and last month, for the comparison line. */
export interface Kpi {
  value: number;
  this_month: number;
  last_month: number;
}

export interface DashboardStats {
  kpis: {
    donations_inr: Kpi;
    donors: Kpi;
    successful_transactions: Kpi;
    active_monthly: Kpi;
    /** Gross volume (before refunds) — Superadmin dashboard */
    gross_inr?: Kpi;
    /** Net received (after refunds) — Superadmin dashboard */
    net_inr?: Kpi;
    /** Total refunded amount — Superadmin dashboard */
    refunds_inr?: Kpi;
    /** All transaction attempts count — Superadmin dashboard */
    total_transactions?: Kpi;
  };
  /** Things to act on, most urgent first; empty when all is well. */
  alerts?: DashboardAlert[];
  /** Latest donations, failed payments and enquiries, newest first. */
  activity?: DashboardActivity[];
  txn_summary?: {
    success_rate: number;
    failed_count: number;
    successful_count: number;
    pending_count: number;
    refunded_amount: number;
    pending_refund_amount: number;
  };
  recent_donations: DonationListItem[];
  recent_enquiries: Enquiry[];
  /** Recent transactions — Superadmin dashboard */
  recent_transactions?: Transaction[];
}

export interface TrendPoint {
  month: string;
  label: string;
  total_inr: number;
  count: number;
}

/** GET admin/dashboard/stats/ — the Super Admin overview cards. Totals only, no donor names. */
export interface OverviewStats {
  /** The homepage impact counter about children, e.g. {value: "400+", label: "Children in school"}; null when there isn't one. */
  total_children: { value: string; label: string } | null;
  /** Active Staff (admin role) accounts. */
  staff_members: number;
  /** Unique donors with a successful donation in the last 12 months. */
  active_donors: number;
  /** Net of refunds, all time, with this and last month. */
  donations_inr: Kpi;
  successful_donations: Kpi;
}

/** GET admin/dashboard/causes/ — net donations per cause in a date range (default: this financial year). */
export interface CauseAllocation {
  from_date: string;
  to_date: string;
  total_inr: number;
  /** Largest first. Every active cause is listed, zero when nothing came in. */
  causes: {
    slug: string;
    name: string;
    donations: number;
    donors: number;
    gross_inr: number;
    net_inr: number;
    /** Percent of total_inr, one decimal. */
    share: number;
  }[];
}

// ---------------------------------------------------------------------------
// Donations and receipts. "Campaign" in the backend is the donation's cause.
// ---------------------------------------------------------------------------

export type DonationStatus = "created" | "paid" | "failed" | "refunded" | "partially_refunded";
export type Frequency = "one_time" | "monthly";

export interface DonationListItem {
  id: string;
  donor_name: string;
  donor_email: string;
  is_anonymous: boolean;
  campaign_name: string;
  campaign_slug: string;
  amount_inr: number;
  refunded_inr: number;
  frequency: Frequency;
  status: DonationStatus;
  transaction_id: string;
  receipt_number: string | null;
  created_at: string;
  paid_at: string | null;
}

export interface ReceiptSummary {
  id: number;
  receipt_number: string;
  financial_year: string;
  status: "pending" | "generated" | "sent" | "cancelled";
  sent_to_email: string;
  email_sent_at: string | null;
  pdf_ready: boolean;
}

export interface DonationDetail extends DonationListItem {
  donor: {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    pan_masked: string;
    city: string;
    state: string;
  };
  subscription: { id: string; status: string; paid_cycles: number } | null;
  receipt: ReceiptSummary | null;
  transaction: Pick<Transaction, "id" | "razorpay_order_id" | "razorpay_payment_id" | "method" | "status" | "paid_at">;
}

// ---------------------------------------------------------------------------
// Transactions and refunds (new endpoints)
// ---------------------------------------------------------------------------

export type TransactionStatus = "success" | "pending" | "failed" | "refunded" | "partially_refunded";
export type PaymentMethod = "upi" | "card" | "netbanking" | "wallet";

export interface Refund {
  id: string;
  razorpay_refund_id: string | null;
  amount_inr: number;
  reason: string;
  /** Pending until Razorpay's refund.processed webhook confirms it. */
  status: "pending" | "processed" | "failed";
  requested_by: string;
  requested_at: string;
  processed_at: string | null;
}

export interface Transaction {
  id: string;
  donation_id: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  donor_name: string;
  donor_email: string;
  is_anonymous: boolean;
  amount_inr: number;
  refunded_inr: number;
  method: PaymentMethod | null;
  status: TransactionStatus;
  gateway_status: string;
  failure_reason: string;
  created_at: string;
  paid_at: string | null;
  has_pending_refund: boolean;
}

export interface TransactionDetail extends Transaction {
  campaign_name: string;
  refundable_inr: number;
  refunds: Refund[];
}

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------

export type EnquiryStatus = "new" | "in_progress" | "resolved";

export interface Enquiry {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  organization: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  admin_notes: string;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Volunteer applications (stored as Inquiry with inquiry_type="volunteer")
// ---------------------------------------------------------------------------

export type VolunteerStatus = "new" | "in_progress" | "resolved";

export interface VolunteerApp {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  organization: string;
  subject: string;      // "Volunteer Application — <Area>"
  message: string;      // "<motivation>\n\nArea of interest: <area>\n\nAvailability: <slot>"
  status: VolunteerStatus;
  admin_notes: string;
  ip_address?: string;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Admin accounts
// ---------------------------------------------------------------------------

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_active: boolean;
  last_login: string | null;
  date_joined: string;
}

// ---------------------------------------------------------------------------
// Reports (new endpoint)
// ---------------------------------------------------------------------------

export type ReportType = "daily" | "monthly" | "yearly" | "cause" | "transactions" | "refunds";
export type ReportFormat = "csv" | "xlsx" | "pdf";
export type ValueKind = "text" | "number" | "inr" | "date" | "percent";

export interface Report {
  type: ReportType;
  from_date: string;
  to_date: string;
  columns: { key: string; label: string; kind: ValueKind }[];
  rows: Record<string, string | number>[];
  summary: { label: string; value: number; kind: ValueKind }[];
}

// ---------------------------------------------------------------------------
// Settings, sessions, notifications (new endpoints)
// ---------------------------------------------------------------------------

export interface FoundationSettings {
  name: string;
  contact_email: string;
  phone: string;
  address: string;
  logo: string | null;
  updated_at: string;
}

export interface SessionInfo {
  id: string;
  device: string;
  ip_address: string;
  last_active: string;
  current: boolean;
}

export interface NotificationPrefs {
  payment_failed: boolean;
  refund_updates: boolean;
  new_enquiry: boolean;
  admin_changes: boolean;
}

export interface NotificationItem {
  id: string;
  kind: "enquiry" | "payment_failed" | "refund" | "admin";
  title: string;
  body: string;
  href: string;
  created_at: string;
  read: boolean;
}

// ---------------------------------------------------------------------------
// Website content (backend apps/content; edited by staff)
// ---------------------------------------------------------------------------

export interface Program {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  cover_image: string | null;
  display_order: number;
  is_active: boolean;
}

export interface GalleryImage {
  id: number;
  title: string;
  caption: string;
  image: string;
  /** Program slug (the backend's SlugRelatedField), or null for photos not tied to one area. */
  program: string | null;
  category: string;
  display_order: number;
  is_active: boolean;
  uploaded_at: string;
}

export interface HeroSection {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  cta_text: string;
  cta_link: string;
  background_image: string | null;
  is_active: boolean;
  updated_at: string;
}

export interface ImpactStat {
  id: number;
  label: string;
  value: string;
  icon: string;
  display_order: number;
  is_active: boolean;
}

export type AboutSectionType = "mission" | "vision" | "story" | "values";

export interface AboutSection {
  id: number;
  section_type: AboutSectionType;
  title: string;
  content: string;
  image: string | null;
  updated_at: string;
}

export interface TeamMember {
  id: number;
  name: string;
  role: string;
  bio: string;
  photo: string | null;
  linkedin: string;
  display_order: number;
  is_active: boolean;
}

// ---------------------------------------------------------------------------
// Super Admin: monthly donations, reconciliation, logs
// ---------------------------------------------------------------------------

export type SubscriptionStatus = "created" | "authenticated" | "active" | "paused" | "halted" | "cancelled" | "completed" | "expired";

export interface Subscription {
  id: string;
  donor_name: string;
  donor_email: string;
  campaign_name: string;
  amount_inr: number;
  status: SubscriptionStatus;
  paid_cycles: number;
  /** 0 means until cancelled. */
  total_cycles: number;
  razorpay_subscription_id: string;
  created_at: string;
  cancelled_at: string | null;
}

export interface ReconciliationRun {
  id: string;
  run_date: string;
  db_total_inr: number;
  razorpay_total_inr: number;
  difference_inr: number;
  status: "matched" | "mismatch" | "failed";
  /** Payments that only one side knows about, for a mismatch. */
  unmatched: { razorpay_payment_id: string; amount_inr: number; side: "razorpay" | "database" }[];
}

export interface NotificationLogEntry {
  id: string;
  donation_id: string;
  recipient: string;
  channel: "email" | "whatsapp";
  template: string;
  status: "sent" | "failed" | "queued";
  error: string;
  sent_at: string | null;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  user_name: string;
  action: string;
  entity_type: string;
  entity_label: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
}
