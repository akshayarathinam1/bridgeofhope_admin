// Types mirroring the Django admin API serializers (apps/admin_api/serializers.py).

export type Role = "admin" | "superadmin";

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
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: UserProfile;
}

/** Shape the backend will return once phone 2FA ships (see docs/backend-contract.md). */
export interface MfaChallenge {
  mfa_required: true;
  mfa_token: string;
  phone_hint: string;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export interface DashboardStats {
  kpis: {
    total_raised_inr: number;
    total_donations_count: number;
    total_donors_count: number;
    active_campaigns_count: number;
    active_subscriptions_count: number;
    new_inquiries_count: number;
    pending_receipts_count: number;
  };
  recent_donations: DonationListItem[];
  monthly_trend: { month: string; total_inr: number; count: number }[];
}

// ---------------------------------------------------------------------------
// Donations, subscriptions, receipts
// ---------------------------------------------------------------------------

export type DonationStatus = "created" | "paid" | "failed" | "refunded" | "partially_refunded";
export type Frequency = "one_time" | "monthly";

export interface DonationListItem {
  id: string;
  donor_name: string;
  donor_email: string;
  campaign_name: string;
  campaign_slug: string;
  amount_inr: number;
  refunded_inr: number;
  frequency: Frequency;
  status: DonationStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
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
    pan_number: string;
    city: string;
    state: string;
  };
  donor_details_at_checkout: Record<string, string>;
  subscription: string | null;
  razorpay_subscription_id: string | null;
  campaign_total_updated: boolean;
  ip_address: string | null;
  user_agent: string;
  receipt: ReceiptSummary | null;
  updated_at: string;
}

export type SubscriptionStatus =
  | "created"
  | "authenticated"
  | "active"
  | "paused"
  | "halted"
  | "cancelled"
  | "completed"
  | "expired";

export interface SubscriptionItem {
  id: string;
  donor_name: string;
  donor_email: string;
  campaign_name: string;
  amount_inr: number;
  status: SubscriptionStatus;
  paid_cycles: number;
  total_cycles: number;
  razorpay_subscription_id: string;
  created_at: string;
  cancelled_at: string | null;
}

// ---------------------------------------------------------------------------
// Campaigns
// ---------------------------------------------------------------------------

export interface PresetAmount {
  id?: number;
  amount_inr: number;
  label: string;
  is_default: boolean;
}

export interface Campaign {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  program: string | null;
  cover_image: string | null;
  icon: string;
  display_order: number;
  goal_inr: number;
  raised_inr: number;
  progress_percent: number;
  donor_count: number;
  status: "active" | "paused" | "completed" | "archived";
  is_featured: boolean;
  allow_custom_amount: boolean;
  ends_at: string | null;
  preset_amounts: PresetAmount[];
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Inquiries
// ---------------------------------------------------------------------------

export type InquiryStatus = "new" | "in_progress" | "responded" | "closed";

export interface Inquiry {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  organization: string;
  inquiry_type: "general" | "volunteer" | "csr" | "donation" | "media" | "other";
  subject: string;
  message: string;
  status: InquiryStatus;
  admin_notes: string;
  ip_address: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Content (CMS)
// ---------------------------------------------------------------------------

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
  created_at: string;
}

export interface GalleryImage {
  id: number;
  title: string;
  caption: string;
  image: string;
  program: string | null;
  category: string;
  display_order: number;
  is_active: boolean;
  uploaded_at: string;
}

export interface FAQ {
  id: number;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
}

export interface PolicyPage {
  id: number;
  slug: string;
  title: string;
  body: string;
  is_published: boolean;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Users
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
// Preview modules — no backend yet (see docs/backend-contract.md)
// ---------------------------------------------------------------------------

export interface OrgSettings {
  org_name: string;
  org_email: string;
  org_phone: string;
  org_address: string;
  org_pan: string;
  org_80g_reg_no: string;
  org_12a_reg_no: string;
  org_darpan_id: string;
  upi_id: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_name: string;
  social_facebook: string;
  social_instagram: string;
  social_linkedin: string;
  social_youtube: string;
  notify_emails: string;
  updated_at: string;
}

export interface AuditEntry {
  id: number;
  actor: string;
  actor_role: Role;
  action: "create" | "update" | "delete" | "login" | "refund" | "cancel" | "export";
  model: string;
  object_id: string;
  object_repr: string;
  changes: Record<string, [unknown, unknown]>;
  ip_address: string;
  created_at: string;
}

export interface NotificationEntry {
  id: number;
  channel: "email" | "sms";
  recipient: string;
  template: string;
  subject: string;
  status: "queued" | "sent" | "failed";
  error: string;
  related: string;
  created_at: string;
}

export interface WebhookEvent {
  id: number;
  razorpay_event_id: string;
  event_type: string;
  processed: boolean;
  processing_error: string;
  received_at: string;
  processed_at: string | null;
}

export interface ReconciliationMismatch {
  id: string;
  kind: "missing_locally" | "status_mismatch" | "amount_mismatch";
  razorpay_payment_id: string;
  donation_id: string | null;
  razorpay_status: string;
  local_status: string | null;
  razorpay_amount_inr: number;
  local_amount_inr: number | null;
  captured_at: string;
}

export interface ReconciliationReport {
  from_date: string;
  to_date: string;
  razorpay_count: number;
  local_count: number;
  razorpay_total_inr: number;
  local_total_inr: number;
  mismatches: ReconciliationMismatch[];
}
